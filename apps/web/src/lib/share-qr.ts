import QRCode from "qrcode";

export function publicBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.BETTER_AUTH_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

/** Crisp SVG QR code (dark teal on white) for a URL. */
export async function qrSvg(url: string, color = "#0A4F4C"): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: color, light: "#FFFFFF" },
  });
}

/** The same QR as a PNG data URL, for the app (which shows it as an image). */
export async function qrPng(text: string, color = "#0A4F4C"): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 360,
    color: { dark: color, light: "#FFFFFF" },
  });
}
