import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Activity, Baby, Building2, Cookie, Database, HeartHandshake, Lock, Mail, Share2, Timer, UserCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { DEFAULT_PLATFORM_NAME, getInvoiceSeller } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { PolicySection } from "@/components/privacy/policy-section";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What DoctorX collects on the website and in the app, why, who sees it, and how to get a copy or delete your account.",
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy policy", url: "/privacy", type: "website" },
};

/** Change this date whenever the text below changes. */
const UPDATED = "02/01/2027";

/** Public policy for the website and the app; both store listings link here. Keep it true to the code. */
export default async function PrivacyPolicyPage() {
  await connection();
  const owner = await getInvoiceSeller(prisma);
  return (
    <PageShell width="md" chrome="desk">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Privacy policy</h1>
        <p className="text-muted-foreground">
          For the DoctorX website and the DoctorX app on Android and iPhone. Last updated {UPDATED}.
        </p>
      </div>

      <PolicySection icon={Building2} hue="teal" title="Who we are">
        <p>
          {owner.name !== DEFAULT_PLATFORM_NAME ? `DoctorX is run by ${owner.name}${owner.address ? `, ${owner.address}` : ""}. ` : ""}
          We decide how the details below are used. Your doctor, clinic or lab also keeps its own
          medical records about you, as the law asks of them.
        </p>
      </PolicySection>

      <PolicySection icon={Database} hue="sky" title="What we collect">
        <ul>
          <li>Your account: name, email, mobile number, photo, and how you sign in.</li>
          <li>Family members you add: name, date of birth and relationship.</li>
          <li>
            Health details you or your doctor enter: visits, symptoms, allergies, medicines, prescriptions, test results, reports you upload,
            readings, diary entries, and messages with your doctor.
          </li>
          <li>Your ABHA number and insurance details, if you add them.</li>
          <li>Payments: amount, status and reference numbers. Card and UPI details go to the payment company, not to us.</li>
          <li>Your city, or your location when you allow it, to show doctors and labs near you.</li>
          <li>Technical details: device type, app version, IP address, a notification token, and error reports.</li>
        </ul>
        <p>Video visits use your camera and microphone during the call only. You can refuse any permission and still use the rest of DoctorX.</p>
      </PolicySection>

      <PolicySection id="phone-health-data" icon={Activity} hue="mint" title="Health data from your phone">
        <p>
          If you connect Health Connect (Android) or Apple Health (iPhone), DoctorX reads only the kinds of data you turn on: steps, distance,
          active calories, workouts, heart rate, resting heart rate, sleep, weight, blood pressure and blood sugar. We use it to show your
          activity next to your readings, for your goals, and for care points. Heart rate is kept as the lowest, average and highest of each
          hour.
        </p>
        <p>
          If you turn on sharing for a doctor, that doctor sees a weekly summary (average steps, active minutes and days, resting heart rate,
          sleep and readings outside your targets) until you turn it off. Weight, blood pressure and blood sugar are saved with your other
          readings, so doctors who can see your readings see them too.
        </p>
        <p>
          We never write to your phone&apos;s health app, never use this data for advertising, and never sell it or give it to others for
          advertising or data mining. You can disconnect at any time and delete everything your phone sent on the Activity page, in the app or
          on the website.
        </p>
      </PolicySection>

      <PolicySection icon={HeartHandshake} hue="peach" title="Why we use it">
        <ul>
          <li>To book, run and remind you of visits, lab tests and other care you ask for.</li>
          <li>To let your doctor treat you with the right information.</li>
          <li>To take payments, give refunds and issue invoices.</li>
          <li>To send the messages you need, and offers or news only if you have not turned them off.</li>
          <li>To keep DoctorX safe, fix faults and follow the law.</li>
        </ul>
        <p>We do not sell your personal details, and we do not use your health details for advertising.</p>
      </PolicySection>

      <PolicySection icon={Share2} hue="lavender" title="Who sees it">
        <ul>
          <li>The doctor, clinic or lab you book, and their staff, for the care they give you.</li>
          <li>People you choose: a caregiver, or anyone you give a shared link or your emergency card.</li>
          <li>
            Companies that work for us, only for their part: payments (Razorpay), text messages and video calls (Twilio), WhatsApp messages
            (Meta), email, phone notifications (Expo, Google and Apple), and hosting. If you type a booking request to the assistant, that
            text may be read by an AI service (OpenAI) to understand it.
          </li>
          <li>The ABDM health network, only when you link your ABHA and give consent.</li>
          <li>Courts or authorities, when the law requires it.</li>
        </ul>
      </PolicySection>

      <PolicySection icon={Cookie} hue="amber" title="Cookies and visitor counts">
        <p>
          We use cookies to keep you signed in and to remember your language, theme and city. Public pages of the website may also use Google
          Analytics and Meta Pixel to count visits. They do not run on your signed-in pages, and the app does not use them.
        </p>
      </PolicySection>

      <PolicySection icon={Timer} hue="rose" title="How long we keep it">
        <p>
          We keep your details while you have an account. After you delete it, medical records, invoices and a security log stay, because the
          law and your doctors need them. The full list is on the <Link href="/delete-account">account deletion page</Link>.
        </p>
      </PolicySection>

      <PolicySection icon={UserCheck} hue="teal" title="Your choices">
        <ul>
          <li>See and correct your details in your account.</li>
          <li>
            Ask for a copy of your data under <Link href="/patient/privacy">Privacy &amp; data</Link>, on the website or in the app.
          </li>
          <li>
            <Link href="/delete-account">Delete your account</Link>.
          </li>
          <li>Turn off offers, notifications, sharing with a doctor, or phone health data at any time.</li>
          <li>Complain to us first. If we do not settle it, you can go to the Data Protection Board of India.</li>
        </ul>
      </PolicySection>

      <PolicySection icon={Baby} hue="peach" title="Children">
        <p>Accounts are for adults. A parent or guardian adds a child as a family member and manages the child&apos;s details.</p>
      </PolicySection>

      <PolicySection icon={Lock} hue="sky" title="How we protect it">
        <p>
          Data travels over encrypted connections. Only people with the right role can open a record, and we keep a log of important actions. No
          system is perfect, so if something goes wrong that affects you, we will tell you.
        </p>
      </PolicySection>

      <PolicySection icon={Mail} hue="mint" title="Questions and complaints">
        <p>
          Write to us from the <Link href="/support">support page</Link>
          {owner.email ? (
            <>
              {" "}
              or at <a href={`mailto:${owner.email}`}>{owner.email}</a>
            </>
          ) : null}
          {owner.phone ? `, or call ${owner.phone}` : ""}. If we change this policy, the new text and date appear on this page.
        </p>
      </PolicySection>
    </PageShell>
  );
}
