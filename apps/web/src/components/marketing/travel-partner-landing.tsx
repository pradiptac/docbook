import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Car,
  ChevronDown,
  FileCheck2,
  HandHeart,
  IndianRupee,
  Inbox,
  Languages,
  LogIn,
  MapPin,
  PencilLine,
  Phone,
  Plane,
  Send,
  ShieldCheck,
  Store,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { getTourismPartnerStatus, hasAnyRole, type TOURISM_PARTNER_TYPES } from "@docbook/business-logic";
import { RegisterForm } from "@/app/(auth)/register/register-form";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { getCurrentUserContext } from "@/lib/session";
import { cn } from "@/lib/utils";

const BUSINESS = "/partner/tourism/business";

type PartnerType = (typeof TOURISM_PARTNER_TYPES)[number];

const HUES = {
  teal: "bg-hue-teal-soft text-hue-teal",
  sky: "bg-hue-sky-soft text-hue-sky",
  peach: "bg-hue-peach-soft text-hue-peach",
  mint: "bg-hue-mint-soft text-hue-mint",
  lavender: "bg-hue-lavender-soft text-hue-lavender",
  amber: "bg-hue-amber-soft text-hue-amber",
};
type Hue = keyof typeof HUES;

const TYPE_LOOK: Record<PartnerType, { icon: LucideIcon; hue: Hue; body: string }> = {
  TRAVEL_AGENT: { icon: Plane, hue: "sky", body: "Tickets and travel plans for the patient and family" },
  HOTEL: { icon: BedDouble, hue: "peach", body: "Rooms near the clinic or hospital, for a night or for weeks" },
  TRANSPORT: { icon: Car, hue: "teal", body: "Station and airport pickup, and rides to appointments" },
  LOCAL_HELPER: { icon: HandHeart, hue: "mint", body: "A person who knows the city and can go along" },
  INTERPRETER: { icon: Languages, hue: "lavender", body: "Help at the clinic in the patient's own language" },
};

const BENEFITS: Array<{ icon: LucideIcon; hue: Hue; title: string; body: string }> = [
  { icon: Inbox, hue: "teal", title: "Requests come to you", body: "See the trip dates and what is needed, then decide if you want it" },
  { icon: PencilLine, hue: "sky", title: "You set the price", body: "Send your own quote for each request. The patient chooses" },
  { icon: IndianRupee, hue: "amber", title: "Paid directly", body: "Patients pay you, not us. We do not hold or refund that money" },
  { icon: ShieldCheck, hue: "lavender", title: "Privacy kept", body: "Requests do not show the patient's name or treatment" },
];

const STEPS: Array<{ icon: LucideIcon; hue: Hue; title: string; body: string }> = [
  { icon: UserPlus, hue: "teal", title: "Create a free account", body: "Your name, email or phone, and a password" },
  { icon: Store, hue: "peach", title: "Describe your business", body: "What you offer, contact person, cities and languages" },
  { icon: FileCheck2, hue: "sky", title: "Add a document", body: "A registration, licence or ID, as PDF, JPG or PNG" },
  { icon: Send, hue: "lavender", title: "Send for review", body: "We check it and may call you. You see the answer in your account" },
];

const NEEDS: Array<{ icon: LucideIcon; hue: Hue; text: string }> = [
  { icon: Store, hue: "peach", text: "Business name" },
  { icon: Phone, hue: "teal", text: "Contact person and phone" },
  { icon: MapPin, hue: "sky", text: "Cities you work in" },
  { icon: Languages, hue: "lavender", text: "Languages you speak" },
  { icon: FileCheck2, hue: "amber", text: "1 to 6 documents, up to 5 MB each" },
];

const FAQ = [
  { q: "Can I offer more than one service?", a: "One account holds one business with one main service. Choose the one you do most." },
  {
    q: "What if my application is refused?",
    a: "You see the reason in your account. Correct it and send it again, up to 5 times in total.",
  },
  {
    q: "I already have an account. Do I need a new one?",
    a: "No. Sign in with it and open your business page. Your other details stay as they are.",
  },
  {
    q: "Can I change my details later?",
    a: "Yes, but not while your application is being checked. You can take it back first if something is wrong.",
  },
];

function Tile({ icon: Icon, hue }: { icon: LucideIcon; hue: Hue }) {
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl", HUES[hue])}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

function Fact({ icon, hue, title, body }: { icon: LucideIcon; hue: Hue; title: string; body: string }) {
  return (
    <li className="uv-panel flex items-start gap-3 p-4">
      <Tile icon={icon} hue={hue} />
      <div className="min-w-0">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
      </div>
    </li>
  );
}

async function ApplyCard({ open }: { open: boolean }) {
  const [ctx, branding] = await Promise.all([getCurrentUserContext(), loadPlatformBranding()]);
  const status = ctx ? await getTourismPartnerStatus(prisma, ctx.me.user.id).catch(() => null) : null;
  const isAdmin = ctx ? hasAnyRole(ctx.roles, ["SUPER_ADMIN"]) : false;
  return (
    <section id="apply" aria-labelledby="apply-title" className="uv-panel flex scroll-mt-24 flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <Tile icon={Store} hue="teal" />
        <div className="min-w-0">
          <h2 id="apply-title" className="text-lg font-semibold">
            {status ? "Your travel business" : "Apply as a partner"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {ctx ? (
              <>
                Signed in as <span className="font-medium break-all text-foreground">{ctx.me.user.email}</span>
              </>
            ) : (
              "First an account, then your business details"
            )}
          </p>
        </div>
      </div>
      {isAdmin ? (
        <>
          <p className="text-sm">An admin account cannot be a travel partner. You can check applications instead.</p>
          <Link href="/admin/travel-partners" className="uv-btn-primary inline-flex h-11 items-center justify-center gap-2">
            Open travel partners
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </>
      ) : !open && !status ? (
        <p className="text-sm">New applications are closed for now. Please look again later.</p>
      ) : ctx ? (
        <Link href={BUSINESS} className="uv-btn-primary inline-flex h-11 items-center justify-center gap-2">
          {status ? "Open your business" : "Continue to your business details"}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : (
        // The form's step bar is made for the page background, not for a card.
        <div className="[&_.sticky]:bg-transparent [&_.sticky]:backdrop-blur-none">
          <RegisterForm nextPath={BUSINESS} note={`Applying is free on ${branding.platformName}.`} />
        </div>
      )}
      {ctx ? null : (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border pt-4 text-sm text-muted-foreground">
          <LogIn className="size-4 text-hue-sky" aria-hidden />
          Already have an account or applied before?
          <Link href={`/login?next=${encodeURIComponent(BUSINESS)}`} className="font-semibold text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </p>
      )}
    </section>
  );
}

export async function TravelPartnerLanding({ types }: { types: PartnerType[] }) {
  const { t } = await getTranslator();
  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-12">
        <div className="uv-fade-up flex flex-col gap-5">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Help patients travel for care with less worry</h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Patients come from other cities for treatment. They need a room, a ride or someone who speaks their language. List your business
            and answer their requests.
          </p>
          <ul className="flex flex-wrap gap-2 text-sm font-medium">
            <li className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5", HUES.mint)}>
              <BadgeCheck className="size-4" aria-hidden />
              Every business is checked
            </li>
            <li className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5", HUES.amber)}>
              <IndianRupee className="size-4" aria-hidden />
              Free to apply
            </li>
          </ul>
          <Image
            src="/cms/travel-partners.webp"
            alt="A guest house host welcoming a couple who have just arrived by car"
            width={1200}
            height={800}
            priority
            sizes="(min-width: 1024px) 640px, 100vw"
            className="aspect-[16/10] w-full rounded-3xl object-cover"
          />
        </div>
        <ApplyCard open={types.length > 0} />
      </div>

      {types.length ? (
        <section aria-labelledby="who-title" className="flex flex-col gap-5">
          <h2 id="who-title" className="text-2xl font-semibold tracking-tight">
            Who can apply
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {types.map((type) => (
              <Fact key={type} {...TYPE_LOOK[type]} title={t(`tourism.partner.type.${type}`)} />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="why-title" className="flex flex-col gap-5">
        <h2 id="why-title" className="text-2xl font-semibold tracking-tight">
          How working with us goes
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <Fact key={b.title} {...b} />
          ))}
        </ul>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="steps-title" className="flex flex-col gap-5">
          <h2 id="steps-title" className="text-2xl font-semibold tracking-tight">
            Four steps to apply
          </h2>
          <ol className="grid gap-3 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <Fact key={s.title} {...s} title={`${i + 1}. ${s.title}`} />
            ))}
          </ol>
        </section>
        <section aria-labelledby="needs-title" className="flex flex-col gap-5">
          <h2 id="needs-title" className="text-2xl font-semibold tracking-tight">
            Keep these ready
          </h2>
          <ul className="uv-panel flex flex-col gap-3 p-4">
            {NEEDS.map(({ icon: Icon, hue, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm">
                <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg", HUES[hue])}>
                  <Icon className="size-4" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="faq-title" className="flex flex-col gap-5">
        <h2 id="faq-title" className="text-2xl font-semibold tracking-tight">
          Good to know
        </h2>
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {FAQ.map((f) => (
            <details key={f.q} className="uv-panel group px-4 py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
