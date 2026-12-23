import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest
import zipfile


ZIP_HELPER = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'server', 'zip-helper.py'))


def run_helper(*args):
    return subprocess.run(
        [sys.executable, ZIP_HELPER, *args],
        capture_output=True,
        text=True,
        timeout=20,
    )


def minimal_valid_glb():
    payload = json.dumps({"asset": {"version": "2.0"}}).encode("utf-8")
    pad = (4 - (len(payload) % 4)) % 4
    payload += b" " * pad
    total = 12 + 8 + len(payload)
    return (
        b"glTF"
        + (2).to_bytes(4, "little")
        + total.to_bytes(4, "little")
        + len(payload).to_bytes(4, "little")
        + (0x4E4F534A).to_bytes(4, "little")
        + payload
    )


class TestZipHelperSecurity(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.tmp.cleanup()

    def test_inspect_filters_metadata_and_invalid_glb_and_symlinks(self):
        zpath = os.path.join(self.tmp.name, 'sample.zip')
        with zipfile.ZipFile(zpath, 'w') as zf:
            zf.writestr('manifest.json', json.dumps({'format': 'ASK_STUDIO_PROJECT', 'version': '1.0', 'models': [{'file': 'models/ok.glb'}]}))
            zf.writestr('metadata/conversion-report.json', '{}')
            zf.writestr('models/ok.glb', minimal_valid_glb())
            zf.writestr('models/fake.glb', b'not-a-real-glb')
            zf.writestr('evil.html', b'<script>alert(1)</script>')
            link = zipfile.ZipInfo('models/link.glb')
            link.external_attr = (stat.S_IFLNK | 0o777) << 16
            zf.writestr(link, '/etc/passwd')

        res = run_helper('inspect', zpath)
        self.assertEqual(res.returncode, 0, res.stderr)
        data = json.loads(res.stdout)
        self.assertEqual(len(data['models']), 1)
        self.assertEqual(data['models'][0]['path'], 'models/ok.glb')
        self.assertEqual(data['importSummary']['metadataSkipped'], 2)
        self.assertGreaterEqual(data['importSummary']['unsupportedFiles'], 3)

    def test_extract_blocks_zip_slip_and_symlinks(self):
        zpath = os.path.join(self.tmp.name, 'slip.zip')
        out_dir = os.path.join(self.tmp.name, 'out')
        with zipfile.ZipFile(zpath, 'w') as zf:
            zf.writestr('../escaped.txt', b'pwned')
            zf.writestr('safe/hello.txt', b'ok')
            link = zipfile.ZipInfo('safe/symlink')
            link.external_attr = (stat.S_IFLNK | 0o777) << 16
            zf.writestr(link, '/etc/shadow')

        res = run_helper('extract', zpath, out_dir)
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertFalse(os.path.exists(os.path.join(self.tmp.name, 'escaped.txt')))
        self.assertTrue(os.path.exists(os.path.join(out_dir, 'safe', 'hello.txt')))
        self.assertFalse(os.path.exists(os.path.join(out_dir, 'safe', 'symlink')))

    def test_extract_assets_allowlists_only_safe_web_assets(self):
        zpath = os.path.join(self.tmp.name, 'assets.zip')
        out_dir = os.path.join(self.tmp.name, 'pkg')
        with zipfile.ZipFile(zpath, 'w') as zf:
            zf.writestr('images/render.webp', b'RIFF\x00\x00\x00\x00WEBP')
            zf.writestr('images/evil.svg', b'<svg><script>alert(1)</script></svg>')
            zf.writestr('images/shell.exe', b'MZ')
            zf.writestr('blueprints/plan.pdf', b'%PDF-1.4')
            zf.writestr('../bad.pdf', b'%PDF-1.4')

        res = run_helper('extract-assets', zpath, out_dir)
        self.assertEqual(res.returncode, 0, res.stderr)
        data = json.loads(res.stdout)
        self.assertEqual(data['imported']['images'], ['images/render.webp'])
        self.assertEqual(data['imported']['blueprints'], ['blueprints/plan.pdf'])
        self.assertFalse(os.path.exists(os.path.join(out_dir, 'images', 'evil.svg')))
        self.assertFalse(os.path.exists(os.path.join(out_dir, 'images', 'shell.exe')))
        self.assertFalse(os.path.exists(os.path.join(self.tmp.name, 'bad.pdf')))

    def test_inspect_accepts_skp_as_convertible_model(self):
        zpath = os.path.join(self.tmp.name, 'skp_proj.zip')
        with zipfile.ZipFile(zpath, 'w') as zf:
            zf.writestr('models/villa.skp', b'\xff\xfe\xff\x0eSketchUp Model')
            zf.writestr('models/scene.rvt', b'proprietary')

        res = run_helper('inspect', zpath)
        self.assertEqual(res.returncode, 0, res.stderr)
        data = json.loads(res.stdout)
        self.assertEqual([m['path'] for m in data['models']], ['models/villa.skp'])
        self.assertTrue(data['models'][0]['convertible'])
        self.assertEqual([u['ext'] for u in data['unsupportedFiles']], ['.rvt'])


if __name__ == '__main__':
    unittest.main()
