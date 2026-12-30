"""Generate ephemeral local test certificates. Nothing is added to portal trust."""
import io
import sys
from pathlib import Path
from datetime import datetime, timezone, timedelta
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from verify import anchors, inspect_pdf
from asn1crypto import keys, x509 as asn, crl
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from pyhanko.sign import signers
from pyhanko.pdf_utils.incremental_writer import IncrementalPdfFileWriter
from pyhanko_certvalidator import ValidationContext
from pyhanko_certvalidator.registry import SimpleCertificateStore

now = datetime.now(timezone.utc)
der = serialization.Encoding.DER
def certificate(name, ca=None):
    key = rsa.generate_private_key(65537, 2048)
    subject = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, name)])
    issuer, issuer_key = ca if ca else (None, key)
    cert = (x509.CertificateBuilder().subject_name(subject)
            .issuer_name(issuer.subject if ca else subject)
            .serial_number(x509.random_serial_number())
            .public_key(key.public_key())
            .not_valid_before(now - timedelta(days=1))
            .not_valid_after(now + timedelta(days=5))
            .add_extension(x509.BasicConstraints(ca=not ca, path_length=None), True)
            .add_extension(x509.KeyUsage(True,True,False,False,False,not ca,not ca,False,False), True)
            .add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()),False)
            .sign(issuer_key, hashes.SHA256()))
    return cert, key

def asncert(cert):
    return asn.Certificate.load(cert.public_bytes(der))

root = certificate("Synthetic test CA")
leaf, key = certificate("Example signatory", root)
registry = SimpleCertificateStore()
root_cert = asncert(root[0])
registry.register(root_cert)
signer = signers.SimpleSigner(asncert(leaf),keys.PrivateKeyInfo.load(key.private_bytes(
    der, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())),registry)
evidence = (x509.CertificateRevocationListBuilder().issuer_name(root[0].subject)
            .last_update(now-timedelta(hours=1)).next_update(now+timedelta(days=1))
            .sign(root[1], hashes.SHA256()))
context = ValidationContext(trust_roots=[root_cert],allow_fetching=False,
    crls=[crl.CertificateList.load(evidence.public_bytes(der))],revocation_mode="require")
data = sys.stdin.buffer.read()
def sign(proof):
    writer = IncrementalPdfFileWriter(io.BytesIO(data))
    return signers.sign_pdf(writer,signers.PdfSignatureMetadata(field_name="TestSignature",
        embed_validation_info=proof,validation_context=context if proof else None),
        signer=signer).getvalue()

signed = sign(True)
if "--sample" in sys.argv:
    sys.stdout.buffer.write(signed)
else:
    def expect(data, roots, wanted):
        report = inspect_pdf(data, roots)
        assert report["state"] == wanted, report
        print(wanted)
    expect(data,anchors(),"unsigned")
    expect(signed,anchors(),"untrusted")
    expect(signed,[root_cert],"trusted")
    expect(sign(False),[root_cert],"evidence")
    expect(signed.replace(b"150 100",b"155 100",1),[root_cert],"invalid")
