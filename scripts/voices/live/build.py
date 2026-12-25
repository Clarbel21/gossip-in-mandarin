"""Build the live chat voice the app downloads: MOSS-TTS-Nano, shrunk to 190 MB, plus each character's voice.

    python build.py <models> <out>

<models> holds the two ONNX repos (README.md says where from). Weights the graphs
share are stored once, in parts small enough for GitHub.
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import soundfile
import soxr
from onnx import TensorProto, helper, numpy_helper
from onnxruntime.quantization import QuantType, quantize_dynamic
from sentencepiece import sentencepiece_model_pb2

REFS = Path(__file__).parent.parent / "refs"
PART = 45_000_000
NORMAL, BYTE = 1, 6  # SentencePiece piece types


def inline_identity(model):
    """Weights that reach a MatMul through an Identity node would be skipped by the quantizer."""
    graph = model.graph
    weights, alias = {i.name for i in graph.initializer}, {}
    for node in list(graph.node):
        source = alias.get(node.input[0], node.input[0]) if node.op_type == "Identity" else None
        if source in weights:
            alias[node.output[0]] = source
            graph.node.remove(node)
    for node in graph.node:
        for k, name in enumerate(node.input):
            node.input[k] = alias.get(name, name)


def to_int8(path, tmp):
    model = onnx.load(path)
    inline_identity(model)
    onnx.save(model, tmp / "in.onnx")
    quantize_dynamic(tmp / "in.onnx", tmp / "out.onnx", op_types_to_quantize=["MatMul", "Gather"], per_channel=True,
                     weight_type=QuantType.QInt8, extra_options={"MatMulConstBOnly": True})
    model = onnx.load(tmp / "out.onnx")
    (tmp / "in.onnx").unlink()
    (tmp / "out.onnx").unlink()
    return model


def to_float16(path):
    """The part that makes the sound: int8 adds noise, float16 storage does not."""
    model = onnx.load(path)
    casts = []
    for init in model.graph.initializer:
        value = numpy_helper.to_array(init)
        if value.dtype == np.float32 and value.nbytes >= 4096:
            name = init.name
            init.CopyFrom(numpy_helper.from_array(value.astype(np.float16), name + "_f16"))
            casts.append(helper.make_node("Cast", [name + "_f16"], [name], to=TensorProto.FLOAT))
    nodes = casts + list(model.graph.node)
    del model.graph.node[:]
    model.graph.node.extend(nodes)
    return model


def move_weights(model, name, data, seen):
    """Move the model's weights to `data`, reusing any that are already there."""
    for init in model.graph.initializer:
        raw = numpy_helper.to_array(init).tobytes()
        if len(raw) < 1024:
            continue
        key = hashlib.sha1(raw).digest()
        if key not in seen:
            data.extend(b"\0" * (-len(data) % 64))
            seen[key] = len(data)
            data.extend(raw)
        for field in ("raw_data", "float_data", "int32_data", "int64_data"):
            init.ClearField(field)
        init.data_location = TensorProto.EXTERNAL
        del init.external_data[:]
        for k, v in (("location", name), ("offset", seen[key]), ("length", len(raw))):
            entry = init.external_data.add()
            entry.key, entry.value = k, str(v)


def character_codes(encoder):
    session = ort.InferenceSession(encoder)
    codes = {}
    for ref in sorted(REFS.glob("*.flac")):
        audio, rate = soundfile.read(ref, dtype="float32")
        stereo = np.stack([soxr.resample(audio, rate, 48000)] * 2)[None]
        out, length = session.run(["audio_codes", "audio_code_lengths"],
                                  {"waveform": stereo, "input_lengths": np.array([stereo.shape[-1]], np.int32)})
        codes[ref.stem] = out[0, :int(length.ravel()[0]), :16].tolist()
    return codes


def main(models, out):
    tts, codec = models / "MOSS-TTS-Nano-100M-ONNX", models / "MOSS-Audio-Tokenizer-Nano-ONNX"
    out.mkdir(parents=True, exist_ok=True)
    lm, seen = bytearray(), {}
    data = {"lm.data": lm, "frame.data": bytearray(), "codec.data": bytearray()}
    for name, source in (("prefill", "moss_tts_prefill"), ("step", "moss_tts_decode_step")):
        model = to_int8(tts / f"{source}.onnx", out)
        move_weights(model, "lm.data", lm, seen)
        onnx.save(model, out / f"{name}.onnx")
    model = to_int8(tts / "moss_tts_local_fixed_sampled_frame.onnx", out)
    move_weights(model, "frame.data", data["frame.data"], {})
    onnx.save(model, out / "frame.onnx")
    model = to_float16(codec / "moss_audio_tokenizer_decode_full.onnx")
    move_weights(model, "codec.data", data["codec.data"], {})
    onnx.save(model, out / "codec.onnx")

    weights = {}
    for name, raw in data.items():
        weights[name] = []
        for at in range(0, len(raw), PART):
            file, part = f"{name}.{at // PART}", raw[at:at + PART]
            (out / file).write_bytes(part)
            weights[name].append([file, len(part)])

    def dump(name, value):
        (out / name).write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    pieces = sentencepiece_model_pb2.ModelProto.FromString((tts / "tokenizer.model").read_bytes()).pieces
    manifest = json.loads((tts / "browser_poc_manifest.json").read_text(encoding="utf-8"))
    prompt, config = manifest["prompt_templates"], manifest["tts_config"]
    start, stop = config["audio_start_token_id"], config["audio_end_token_id"]
    dump("pieces.json", [p.piece if p.type == NORMAL else 0 for p in pieces])
    dump("voices.json", character_codes(codec / "moss_audio_tokenizer_encode.onnx"))
    dump("index.json", {
        "weights": weights,
        "byte0": next(i for i, p in enumerate(pieces) if p.type == BYTE),
        "before": [*prompt["user_prompt_prefix_token_ids"], start],
        "after": [stop, *prompt["user_prompt_after_reference_token_ids"]],
        "end": [*prompt["assistant_prompt_prefix_token_ids"], start],
        "slot": config["audio_user_slot_token_id"],
        "reply": config["audio_assistant_slot_token_id"],
        "pad": config["audio_pad_token_id"],
    })


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
