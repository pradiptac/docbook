# Storage for reports and prescriptions

Patients' health-record files (lab reports, scans, discharge summaries, prescriptions, bills) can live on the server's disk or in an S3-compatible bucket.

## Set it up

Admin → Settings → **Storage (reports & prescriptions)**:

| Setting | Notes |
| --- | --- |
| Where files are kept | Local disk (default) or S3-compatible bucket |
| S3 bucket name | Private bucket, for example `docbook-health-records` |
| Region | Mumbai `ap-south-1` or Hyderabad `ap-south-2` recommended for health data; `auto` for Cloudflare R2 |
| Custom endpoint | Empty for AWS. R2: `https://<account>.r2.cloudflarestorage.com`; also Wasabi, DigitalOcean Spaces, MinIO |
| Access key ID / Secret access key | Stored encrypted, shown masked |
| Path-style URLs | On only for MinIO and similar |
| Reports folder | Lab reports, scans, discharge summaries. Default `reports` |
| Prescriptions folder | Default `prescriptions` |
| Other files folder | Bills and other files. Default `records` |

Press **Run test** after saving: it writes, reads back and deletes a small file in the reports and prescriptions folders and tells you what is wrong (bucket not found, wrong region, access denied).

Every value can also come from the environment: `STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE`. Values saved in Settings win.

## How files are laid out

`<folder>/<patient user id>/<time>-<hash>-<id>-<file name>`, for example `prescriptions/abc123/1797690710344-5a83…-prescription.pdf`.

- The bucket stays private. Docbook checks who may open a file (the patient, or a doctor they shared it with) and streams it; it never hands out bucket links.
- AWS uploads ask for server-side encryption (AES-256). Other providers encrypt by default.
- Files saved before a switch keep working: S3 keys are stored as `s3:<bucket>/<path>`, older keys still read from disk. Moving old files into the bucket is a separate, manual copy.
- Doctor photos, clinic logos, CMS images and invoices stay on local storage.

## Minimal IAM policy (AWS)

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
    "Resource": "arn:aws:s3:::docbook-health-records/*"
  }]
}
```

Turn on **Block all public access** and **versioning** on the bucket.
