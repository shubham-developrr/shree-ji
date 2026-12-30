"""Offline, present-time signature checks. No document-supplied network requests."""
import sys
import io
import json
import logging
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE.parent / ".local-deps"))
logging.disable(logging.CRITICAL)
if sys.platform == "linux":
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (288 << 20, 288 << 20))
    resource.setrlimit(resource.RLIMIT_CPU, (8, 9))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))

from pyhanko.keys import load_cert_from_pemder
from pyhanko.pdf_utils.reader import PdfFileReader
from pyhanko.sign.validation import (
    DocumentSecurityStore, SignatureCoverageLevel, validate_pdf_signature
)
from pyhanko.sign.validation.errors import NoDSSFoundError
from pyhanko.sign.validation.settings import KeyUsageConstraints
from pyhanko_certvalidator import ValidationContext

PINS = {
    "2022": "9a3fd3176798e842ddcb12c262f11cfacca70a8b84c6ea6fda30842a95a94cd8",
    "2022SPL": "b724689b79b2ef9421ef8f5cc733eb093851b170ee715177005a09f226d8c91a",
}
USAGE = KeyUsageConstraints(key_usage={"digital_signature", "non_repudiation"},
                            match_all_key_usages=False)


def anchors():
    roots = []
    for name, pin in PINS.items():
        cert = load_cert_from_pemder(str(BASE / "rcai" / (name + ".cer")))
        if cert.sha256.hex() != pin:
            raise ValueError()
        if cert.not_valid_before <= datetime.now(timezone.utc) <= cert.not_valid_after:
            roots.append(cert)
    if not roots:
        raise ValueError()
    return roots


def label(value):
    if isinstance(value, list):
        value = value[0] if value else ""
    return "".join(c for c in str(value or "") if unicodedata.category(c)[0] != "C")[:120]


def check(sig, roots, dss):
    crls, ocsps = [], []
    for attr in sig.signer_info["signed_attrs"]:
        if attr["type"].native == "adobe_revocation_info_archival":
            for info in attr["values"]:
                crls.extend(info["crl"])
                ocsps.extend(info["ocsp"])

    def validate(mode):
        params = dict(trust_roots=roots, allow_fetching=False, revocation_mode=mode,
                      crls=crls, ocsps=ocsps, weak_hash_algos={"md2","md5","sha1"})
        ctx = dss.as_validation_context(params) if dss else ValidationContext(**params)
        return validate_pdf_signature(sig, signer_validation_context=ctx,
                                      ts_validation_context=ctx, key_usage_settings=USAGE)

    status = validate("require")
    cert = sig.signer_cert
    now = datetime.now(timezone.utc)
    subject = cert.subject.native
    result = dict(signer=label(subject.get("common_name")),
                  organisation=label(subject.get("organization_name")),
                  issuer=label(cert.issuer.native.get("common_name")),
                  validUntil=cert.not_valid_after.date().isoformat(),
                  algorithm=label(status.md_algorithm),
                  fingerprint=cert.sha256.hex(),
                  whole=status.coverage == SignatureCoverageLevel.ENTIRE_FILE,
                  intact=bool(status.intact and status.valid))
    if not status.intact or not status.valid:
        state = "invalid"
    elif status.revoked:
        state = "revoked"
    elif status.coverage != SignatureCoverageLevel.ENTIRE_FILE:
        state = "revision"
    elif not cert.not_valid_before <= now <= cert.not_valid_after:
        state = "expired"
    elif status.md_algorithm not in {"sha256","sha384","sha512","sha3_256","sha3_384","sha3_512"}:
        state = "unsupported"
    elif status.bottom_line and status.trusted and not cert.ca:
        state = "trusted"
    elif not status.trusted:
        # A second pass may explain an incomplete check, never grant trust.
        diagnostic = validate("soft-fail")
        state = "revoked" if diagnostic.revoked else ("evidence" if diagnostic.trusted else "untrusted")
    else:
        state = "unsupported"
    return dict(result, state=state)


def inspect_pdf(data, roots):
    reader = PdfFileReader(io.BytesIO(data), strict=True)
    signatures = reader.embedded_regular_signatures
    if not signatures:
        return {"state": "unsigned", "signatures": []}
    if len(signatures) > 8:
        raise ValueError()
    try:
        dss = DocumentSecurityStore.read_dss(reader)
    except NoDSSFoundError:
        dss = None
    results = []
    for sig in signatures:
        try:
            results.append(check(sig, roots, dss))
        except Exception:
            results.append({"state": "unsupported"})
    states = {r["state"] for r in results}
    state = next(key for key in ("invalid","revoked","unsupported","expired","untrusted",
                                  "evidence","revision","trusted") if key in states)
    return {"state": state, "signatures": results}


if __name__ == "__main__":
    roots = anchors()
    if "--ready" in sys.argv:
        print("ready")
    else:
        try:
            result = inspect_pdf(sys.stdin.buffer.read(8 * 1024 * 1024 + 1), roots)
        except Exception:
            result = {"state": "unsupported", "signatures": []}
        print(json.dumps(result))
