"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ImageIcon,
  Images,
  Loader2,
  MessageSquareWarning,
  Save,
  Send,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { ARTICLE_AGE_GROUPS } from "@docbook/validation";
import { useT } from "@/components/i18n/locale-provider";
import { ImageCropUpload, type CropUploadControl } from "@/components/media/image-crop-upload";
import { MediaPickerDialog } from "@/components/cms/media-library";
import { StatusChip } from "@/components/community/status-chip";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/ui/ask";

const SummernoteEditor = dynamic(() => import("@/app/admin/cms/summernote-editor").then((m) => ({ default: m.SummernoteEditor })), {
  ssr: false,
  loading: () => <div className="db-shimmer h-[420px] rounded-xl" aria-hidden />,
});

export type EditableArticle = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  status: string;
  bodyHtml: string;
  coverImageUrl: string | null;
  coverAlt: string | null;
  specialityId: string | null;
  ageGroups: string[];
  topics: string[];
  authorDoctorId: string | null;
  reviewerDoctorId: string | null;
  reviewNote: string | null;
  author: string | null;
};

export type ArticleOptions = {
  specialities: Array<{ id: string; name: string }>;
  concerns: Array<{ slug: string; name: string }>;
  doctors: Array<{ id: string; name: string }>;
};

const STATUS_KEY: Record<string, MessageKey> = {
  DRAFT: "articles.sDraft",
  SUBMITTED: "articles.sSubmitted",
  CHANGES_REQUESTED: "articles.sChanges",
  PUBLISHED: "articles.sPublished",
  ARCHIVED: "articles.sArchived",
};

const AGE_KEY: Record<string, MessageKey> = {
  all: "articles.ageAll",
  children: "articles.ageChildren",
  teens: "articles.ageTeens",
  adults: "articles.ageAdults",
  seniors: "articles.ageSeniors",
  women: "articles.ageWomen",
};

const COVER_PRESETS = [{ id: "16:9", label: "16:9", aspect: 16 / 9 }];

function wordCount(html: string) {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();
  return text ? text.split(/\s+/).length : 0;
}

/**
 * Article editor shared by doctors (draft, send for review) and editors
 * (edit any article, choose author and reviewer, publish or send back).
 */
export function ArticleEditor({
  mode,
  initial,
  options,
  verified = true,
}: {
  mode: "doctor" | "editor";
  initial: EditableArticle | null;
  options: ArticleOptions;
  verified?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [article, setArticle] = useState(initial);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    summary: initial?.summary ?? "",
    bodyHtml: initial?.bodyHtml ?? "",
    coverImageUrl: initial?.coverImageUrl ?? "",
    coverAlt: initial?.coverAlt ?? "",
    specialityId: initial?.specialityId ?? "",
    ageGroups: initial?.ageGroups ?? [],
    topics: initial?.topics ?? [],
    authorDoctorId: initial?.authorDoctorId ?? "",
    reviewerDoctorId: initial?.reviewerDoctorId ?? "",
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [askNote, setAskNote] = useState(false);
  const [picker, setPicker] = useState(false);
  const [topicPick, setTopicPick] = useState("");
  const cropRef = useRef<CropUploadControl | null>(null);

  const status = article?.status ?? "DRAFT";
  const locked = mode === "doctor" && !(status === "DRAFT" || status === "CHANGES_REQUESTED");
  const words = useMemo(() => wordCount(form.bodyHtml), [form.bodyHtml]);
  const concernName = useMemo(() => new Map(options.concerns.map((c) => [c.slug, c.name])), [options.concerns]);
  const base = mode === "doctor" ? "/api/v1/doctors/me/articles" : "/api/v1/admin/articles";
  const listPath = mode === "doctor" ? "/doctor/articles" : "/admin/articles";

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setNotice(null);
  }

  async function call(path: string, method: string, body?: unknown) {
    const res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as (EditableArticle & { message?: string }) | null;
    if (!res?.ok) throw new Error(json?.message ?? t("qa.sendFailed"));
    return json as EditableArticle;
  }

  function payload() {
    return {
      title: form.title,
      summary: form.summary,
      bodyHtml: form.bodyHtml,
      coverImageUrl: form.coverImageUrl || null,
      coverAlt: form.coverAlt || null,
      specialityId: form.specialityId || null,
      ageGroups: form.ageGroups,
      topics: form.topics,
      ...(mode === "editor" ? { authorDoctorId: form.authorDoctorId || null, reviewerDoctorId: form.reviewerDoctorId || null } : {}),
    };
  }

  /** Saves the form; on a new article, moves to its edit page. Returns the saved article. */
  async function save(): Promise<EditableArticle | null> {
    if (!article) {
      const created = await call(base, "POST", payload());
      setArticle(created);
      setDirty(false);
      router.replace(`${listPath}/${created.id}`);
      return created;
    }
    if (!dirty || locked) return article;
    const saved = await call(`${base}/${article.id}`, "PUT", payload());
    setArticle(saved);
    setDirty(false);
    return saved;
  }

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("qa.sendFailed"));
    } finally {
      setBusy(null);
    }
  }

  const onSave = () =>
    run("save", async () => {
      await save();
      setNotice(t("articles.saved"));
      router.refresh();
    });

  const onSubmitForReview = () =>
    run("submit", async () => {
      const saved = await save();
      if (!saved) return;
      setArticle(await call(`${base}/${saved.id}/submit`, "POST"));
      setNotice(t("articles.submittedNotice"));
      router.refresh();
    });

  const onWithdraw = () =>
    run("withdraw", async () => {
      if (!article) return;
      setArticle(await call(`${base}/${article.id}/withdraw`, "POST"));
      router.refresh();
    });

  const onDelete = () =>
    run("delete", async () => {
      if (!article || !(await askConfirm(t("articles.deleteConfirm"), { confirmLabel: t("articles.delete"), destructive: true }))) return;
      await call(`${base}/${article.id}`, "DELETE");
      router.push(listPath);
      router.refresh();
    });

  const decide = (action: "publish" | "request_changes" | "archive" | "unpublish") =>
    run(action, async () => {
      const saved = await save();
      if (!saved) return;
      const next = await call(`${base}/${saved.id}/decision`, "POST", {
        action,
        note: action === "request_changes" ? note : undefined,
        reviewerDoctorId: form.reviewerDoctorId || null,
      });
      setArticle(next);
      setAskNote(false);
      setNote("");
      setNotice(action === "publish" ? t("articles.publishedNotice") : t("articles.saved"));
      router.refresh();
    });

  async function uploadCover(blob: Blob, fileName: string) {
    const fd = new FormData();
    fd.append("file", blob, fileName);
    if (form.coverAlt) fd.append("alt", form.coverAlt);
    const res = await fetch("/api/v1/articles/images", { method: "POST", body: fd }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as { url?: string; message?: string } | null;
    if (!res?.ok || !json?.url) throw new Error(json?.message ?? t("qa.sendFailed"));
    update("coverImageUrl", json.url);
  }

  function toggleAge(g: string) {
    update("ageGroups", form.ageGroups.includes(g) ? form.ageGroups.filter((x) => x !== g) : [...form.ageGroups, g]);
  }

  const label = "flex flex-col gap-1.5 text-sm font-medium text-foreground";
  const panel = "rounded-2xl border border-border bg-card p-4";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        {status === "CHANGES_REQUESTED" && article?.reviewNote ? (
          <div className="flex gap-3 rounded-2xl border border-warning/30 bg-warning-soft/70 p-4 text-sm">
            <MessageSquareWarning className="mt-0.5 size-4.5 shrink-0 text-warning" aria-hidden />
            <div>
              <p className="font-semibold text-foreground">{t("articles.editorNote")}</p>
              <p className="mt-0.5 whitespace-pre-line text-foreground/90">{article.reviewNote}</p>
            </div>
          </div>
        ) : null}
        {locked ? (
          <p className="flex items-center gap-2 rounded-2xl border border-info/25 bg-info-soft/60 px-4 py-3 text-sm text-foreground">
            <BadgeCheck className="size-4 text-info" aria-hidden />
            {status === "SUBMITTED" ? t("articles.lockedReview") : t("articles.lockedLive")}
          </p>
        ) : null}
        <div className={cn(panel, "flex flex-col gap-4 p-5")}>
          <label className={label}>
            {t("articles.fTitle")}
            <input
              className="uv-input h-12 rounded-xl text-lg font-semibold"
              value={form.title}
              disabled={locked}
              minLength={10}
              maxLength={140}
              placeholder={t("articles.fTitlePh")}
              onChange={(e) => update("title", e.target.value)}
            />
          </label>
          <label className={label}>
            {t("articles.fSummary")}
            <textarea
              className="uv-input min-h-20 rounded-xl py-2.5 leading-relaxed"
              value={form.summary}
              disabled={locked}
              maxLength={300}
              placeholder={t("articles.fSummaryPh")}
              onChange={(e) => update("summary", e.target.value)}
            />
            <span className="text-xs font-normal text-muted-foreground">{t("qa.chars", { n: form.summary.length, max: 300 })}</span>
          </label>
          <div className={label}>
            <span className="flex items-center justify-between">
              {t("articles.fBody")}
              <span className="text-xs font-normal text-muted-foreground">{t("articles.words", { n: words })}</span>
            </span>
            {locked ? (
              <div className="article-prose max-h-[520px] overflow-auto rounded-xl border border-border p-4 font-normal" dangerouslySetInnerHTML={{ __html: form.bodyHtml }} />
            ) : (
              <SummernoteEditor
                value={form.bodyHtml}
                onChange={(html) => update("bodyHtml", html)}
                height={420}
                placeholder={t("articles.fBodyPh")}
                uploadUrl="/api/v1/articles/images"
              />
            )}
            <span className="text-xs font-normal text-muted-foreground">{t("articles.fBodyHint")}</span>
          </div>
        </div>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <div className={cn(panel, "flex flex-col gap-3")}>
          <div className="flex items-center justify-between gap-2">
            <StatusChip status={status} label={t(STATUS_KEY[status] ?? "articles.sDraft")} />
            {article && status === "PUBLISHED" ? (
              <Link href={`/health/${article.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
                {t("articles.view")}
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
          {mode === "doctor" && !verified ? (
            <p className="flex gap-2 rounded-xl bg-warning-soft px-3 py-2 text-[13px] text-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              {t("articles.notVerified")}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-[13px] text-destructive">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="flex items-center gap-1.5 rounded-xl bg-success-soft px-3 py-2 text-[13px] text-success">
              <Check className="size-4" aria-hidden />
              {notice}
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            {!locked ? (
              <button type="button" onClick={onSave} disabled={Boolean(busy)} className="uv-btn-secondary h-10 gap-2 rounded-xl text-sm">
                {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                {t("articles.save")}
              </button>
            ) : null}
            {mode === "doctor" && !locked ? (
              <button type="button" onClick={onSubmitForReview} disabled={Boolean(busy) || !verified} className="uv-btn-primary h-10 gap-2 rounded-xl text-sm font-semibold">
                {busy === "submit" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
                {t("articles.submit")}
              </button>
            ) : null}
            {mode === "doctor" && status === "SUBMITTED" ? (
              <button type="button" onClick={onWithdraw} disabled={Boolean(busy)} className="uv-btn-secondary h-10 gap-2 rounded-xl text-sm">
                <Undo2 className="size-4" aria-hidden />
                {t("articles.withdraw")}
              </button>
            ) : null}
            {mode === "editor" && status !== "PUBLISHED" ? (
              <button type="button" onClick={() => decide("publish")} disabled={Boolean(busy) || (!article && !form.title)} className="uv-btn-primary h-10 gap-2 rounded-xl text-sm font-semibold">
                {busy === "publish" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <BadgeCheck className="size-4" aria-hidden />}
                {t("articles.publish")}
              </button>
            ) : null}
            {mode === "editor" && status === "SUBMITTED" ? (
              askNote ? (
                <div className="flex flex-col gap-2 rounded-xl border border-border p-2.5">
                  <textarea
                    className="uv-input min-h-24 rounded-lg py-2 text-sm"
                    value={note}
                    maxLength={1000}
                    placeholder={t("articles.notePh")}
                    onChange={(e) => setNote(e.target.value)}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => decide("request_changes")} disabled={Boolean(busy) || !note.trim()} className="uv-btn-primary h-9 flex-1 rounded-lg text-sm">
                      {t("articles.sendBack")}
                    </button>
                    <button type="button" onClick={() => setAskNote(false)} className="uv-btn-secondary h-9 rounded-lg px-3 text-sm" aria-label={t("qa.dCancel")}>
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setAskNote(true)} className="uv-btn-secondary h-10 gap-2 rounded-xl text-sm">
                  <MessageSquareWarning className="size-4" aria-hidden />
                  {t("articles.requestChanges")}
                </button>
              )
            ) : null}
            {mode === "editor" && status === "PUBLISHED" ? (
              <button type="button" onClick={() => decide("unpublish")} disabled={Boolean(busy)} className="uv-btn-secondary h-10 gap-2 rounded-xl text-sm">
                <Undo2 className="size-4" aria-hidden />
                {t("articles.unpublish")}
              </button>
            ) : null}
            {mode === "editor" && article && status !== "ARCHIVED" ? (
              <button type="button" onClick={() => decide("archive")} disabled={Boolean(busy)} className="h-9 text-sm text-muted-foreground hover:text-foreground">
                {t("articles.archive")}
              </button>
            ) : null}
            {mode === "doctor" && article && !locked ? (
              <button type="button" onClick={onDelete} disabled={Boolean(busy)} className="inline-flex h-9 items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-destructive">
                <Trash2 className="size-3.5" aria-hidden />
                {t("articles.delete")}
              </button>
            ) : null}
          </div>
          {mode === "doctor" && !locked ? <p className="text-xs leading-relaxed text-muted-foreground">{t("articles.submitHint")}</p> : null}
        </div>

        <div className={cn(panel, "flex flex-col gap-3")}>
          <p className="text-sm font-medium text-foreground">{t("articles.fCover")}</p>
          <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-dashed border-border bg-gradient-to-br from-brand-soft via-info-soft to-success-soft">
            {form.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.coverImageUrl} alt={form.coverAlt} className="size-full object-cover" />
            ) : (
              <span className="flex size-full items-center justify-center">
                <ImageIcon className="size-8 text-brand/60" aria-hidden />
              </span>
            )}
          </div>
          {!locked ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => cropRef.current?.pick()} className="uv-btn-secondary h-9 flex-1 gap-1.5 rounded-lg text-sm">
                <ImageIcon className="size-4" aria-hidden />
                {form.coverImageUrl ? t("articles.fCoverReplace") : t("articles.fCoverUpload")}
              </button>
              {mode === "editor" ? (
                <button type="button" onClick={() => setPicker(true)} className="uv-btn-secondary h-9 gap-1.5 rounded-lg px-3 text-sm" aria-label="Media library">
                  <Images className="size-4" aria-hidden />
                </button>
              ) : null}
              {form.coverImageUrl ? (
                <button type="button" onClick={() => update("coverImageUrl", "")} className="uv-btn-secondary h-9 rounded-lg px-3 text-sm" aria-label={t("articles.fCoverRemove")}>
                  <X className="size-4" aria-hidden />
                </button>
              ) : null}
            </div>
          ) : null}
          <ImageCropUpload
            label={t("articles.fCover")}
            hideTrigger
            controlRef={cropRef}
            aspectPresets={COVER_PRESETS}
            defaultAspectId="16:9"
            applyLabel={t("articles.fCoverUpload")}
            onCropped={uploadCover}
          />
          {form.coverImageUrl ? (
            <label className={label}>
              <span className="text-[13px]">{t("articles.fCoverAlt")}</span>
              <input className="uv-input h-9 rounded-lg text-sm" value={form.coverAlt} disabled={locked} maxLength={200} onChange={(e) => update("coverAlt", e.target.value)} />
            </label>
          ) : null}
        </div>

        <div className={cn(panel, "flex flex-col gap-3")}>
          <label className={label}>
            {t("qa.fSpeciality")}
            <select className="uv-input h-10 rounded-lg text-sm" value={form.specialityId} disabled={locked} onChange={(e) => update("specialityId", e.target.value)}>
              <option value="">{t("qa.fChoose")}</option>
              {options.specialities.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-foreground">{t("articles.fAges")}</legend>
            <div className="flex flex-wrap gap-1.5">
              {ARTICLE_AGE_GROUPS.map((g) => {
                const on = form.ageGroups.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    disabled={locked}
                    aria-pressed={on}
                    onClick={() => toggleAge(g)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      on ? "border-brand bg-brand-soft text-brand-ink" : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(AGE_KEY[g])}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="article-topic" className="text-sm font-medium text-foreground">
              {t("articles.fTopics")}
            </label>
            {form.topics.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {form.topics.map((slug) => (
                  <li key={slug} className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pr-1 pl-2.5 text-xs">
                    {concernName.get(slug) ?? slug}
                    {!locked ? (
                      <button
                        type="button"
                        onClick={() => update("topics", form.topics.filter((x) => x !== slug))}
                        className="rounded-full p-0.5 text-muted-foreground hover:bg-card hover:text-foreground"
                        aria-label={`${t("articles.fCoverRemove")} ${concernName.get(slug) ?? slug}`}
                      >
                        <X className="size-3" aria-hidden />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {!locked && form.topics.length < 8 ? (
              <select
                id="article-topic"
                className="uv-input h-10 rounded-lg text-sm"
                value={topicPick}
                onChange={(e) => {
                  const v = e.target.value;
                  setTopicPick("");
                  if (v && !form.topics.includes(v)) update("topics", [...form.topics, v]);
                }}
              >
                <option value="">{t("articles.fAddTopic")}</option>
                {options.concerns
                  .filter((c) => !form.topics.includes(c.slug))
                  .map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
              </select>
            ) : null}
            <span className="text-xs text-muted-foreground">{t("articles.fTopicsHint")}</span>
          </div>
        </div>

        {mode === "editor" ? (
          <div className={cn(panel, "flex flex-col gap-3")}>
            <label className={label}>
              {t("articles.fAuthor")}
              <select className="uv-input h-10 rounded-lg text-sm" value={form.authorDoctorId} onChange={(e) => update("authorDoctorId", e.target.value)}>
                <option value="">{t("articles.fEditorial")}</option>
                {options.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              {t("articles.fReviewer")}
              <select className="uv-input h-10 rounded-lg text-sm" value={form.reviewerDoctorId} onChange={(e) => update("reviewerDoctorId", e.target.value)}>
                <option value="">{t("articles.fNoReviewer")}</option>
                {options.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <span className="text-xs font-normal text-muted-foreground">{t("articles.fReviewerHint")}</span>
            </label>
          </div>
        ) : null}
      </aside>
      {picker ? (
        <MediaPickerDialog
          onClose={() => setPicker(false)}
          onPick={(m) => {
            update("coverImageUrl", m.url);
            if (m.alt && !form.coverAlt) update("coverAlt", m.alt);
            setPicker(false);
          }}
        />
      ) : null}
    </div>
  );
}
