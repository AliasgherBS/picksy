'use client';

/**
 * The compose island (§7.1 P2–P9).
 *
 * Everything here works with the assistant switched off: photographs, titles,
 * prices, notes, the question and the mode are all typed. Voice (W15), the
 * AI fill (W16) and the region editor (W12) are enhancements layered over
 * this path, never in front of it (§10.3).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import NextImage from 'next/image';
import { Camera, Image as ImageIcon, Pin, Plus, Sparkle, Spinner, X } from '@/components/icons';
import { RegionEditor } from '@/components/region-editor';
import { MicButton } from '@/components/mic-button';
import { useToast } from '@/components/toast';
import { Field } from '@/components/field';
import { newRegionId } from '@/lib/ids.ts';
import { isRtl, t } from '@/lib/language.ts';
import type { Locale } from '@/lib/language.ts';
import {
  ACCEPT,
  UploadError,
  rejectReason,
  uploadImage,
} from '@/lib/client/upload.ts';
import type { UploadMode } from '@/lib/client/upload.ts';
import {
  clearDraft,
  emptyDraft,
  loadDraft,
  rememberOwned,
  saveDraft,
} from '@/lib/client/draft.ts';
import type { Draft, DraftOption } from '@/lib/client/draft.ts';
import type { Region } from '@/lib/types.ts';

import { MAX_OPTIONS, MIN_OPTIONS } from '@/lib/limits.ts';

type Props = { uploadMode: UploadMode; assistant: 'openai' | 'fixtures' };

let localCounter = 0;
const nextLocalId = () => `o${++localCounter}-${Date.now().toString(36)}`;

export function Compose({ uploadMode }: Props) {
  const router = useRouter();
  const toast = useToast();

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(0);
  const [creating, setCreating] = useState(false);
  const [marking, setMarking] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [thinking, setThinking] = useState<'structure' | 'describe' | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  /** Dashed, unconfirmed boxes per option, keyed by local id (§W17). */
  const [suggested, setSuggested] = useState<Record<string, Region[]>>({});
  const [suggesting, setSuggesting] = useState<string | null>(null);

  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  /* --- draft (§7.1 P9) -------------------------------------------------- */

  useEffect(() => {
    // localStorage does not exist on the server, so the restore cannot happen
    // during render without a hydration mismatch. One pass, once, on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft((current) => loadDraft() ?? current);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    if (draft.options.length === 0 && !draft.question) return;
    saveDraft(draft);
  }, [draft, restored]);

  const patch = useCallback((change: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...change }));
  }, []);

  const patchOption = useCallback(
    (localId: string, change: Partial<DraftOption>) => {
      setDraft((current) => ({
        ...current,
        options: current.options.map((option) =>
          option.localId === localId ? { ...option, ...change } : option,
        ),
      }));
    },
    [],
  );

  /* --- adding photographs (§7.1 P2, P3) --------------------------------- */

  const uploadOne = useCallback(
    async (file: File, localId: string) => {
      try {
        const result = await uploadImage(file, uploadMode);
        patchOption(localId, {
          url: result.url,
          width: result.width,
          height: result.height,
          aiUrl: result.aiUrl,
          failed: undefined,
        });
      } catch (error) {
        const message =
          error instanceof UploadError
            ? error.message
            : t('err.generic');
        // Never silently drop: the row stays and shows a retry chip (§7.1 P3).
        patchOption(localId, { failed: message });
      }
    },
    [patchOption, uploadMode],
  );

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const incoming = [...files];
      if (incoming.length === 0) return;

      let room = MAX_OPTIONS - draft.options.length;
      if (room <= 0) {
        toast(t('err.tooMany'), 'warn');
        return;
      }
      if (incoming.length > room) {
        toast(t('err.tooMany'), 'warn');
      }

      for (const file of incoming.slice(0, room)) {
        const reason = rejectReason(file);
        if (reason) {
          toast(reason, 'warn');
          room -= 0;
          continue;
        }
        const localId = nextLocalId();
        setDraft((current) => ({
          ...current,
          options: [
            ...current.options,
            {
              localId,
              url: '',
              width: 0,
              height: 0,
              title: '',
              price: '',
              note: '',
              aiFilled: false,
              regions: [],
            },
          ],
        }));
        setBusy((n) => n + 1);
        void uploadOne(file, localId).finally(() => setBusy((n) => n - 1));
      }
    },
    [draft.options.length, toast, uploadOne],
  );

  const retry = useCallback(() => {
    galleryInput.current?.click();
  }, []);

  const removeOption = useCallback((localId: string) => {
    setDraft((current) => ({
      ...current,
      options: current.options.filter((option) => option.localId !== localId),
    }));
  }, []);

  const move = useCallback((from: number, to: number) => {
    setDraft((current) => {
      if (to < 0 || to >= current.options.length) return current;
      const options = [...current.options];
      const [lifted] = options.splice(from, 1);
      options.splice(to, 0, lifted!);
      return { ...current, options };
    });
  }, []);

  /* --- pointer drag to reorder (§7.1 P3) -------------------------------- */

  const rows = useRef(new Map<string, HTMLLIElement>());
  const drag = useRef<{ id: string; active: boolean; timer?: number } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const onPointerDown = (event: React.PointerEvent, localId: string) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const start = () => {
      drag.current = { id: localId, active: true };
      setDragging(localId);
    };
    if (event.pointerType === 'touch') {
      // Long-press, so a thumb scrolling the page does not pick a row up.
      const timer = window.setTimeout(start, 250);
      drag.current = { id: localId, active: false, timer };
    } else {
      start();
    }
  };

  const endDrag = useCallback(() => {
    if (drag.current?.timer) window.clearTimeout(drag.current.timer);
    drag.current = null;
    setDragging(null);
  }, []);

  const onPointerMove = (event: React.PointerEvent) => {
    const state = drag.current;
    if (!state?.active) return;
    event.preventDefault();
    const order = draft.options.map((option) => option.localId);
    const from = order.indexOf(state.id);
    if (from < 0) return;
    let to = from;
    order.forEach((id, index) => {
      const element = rows.current.get(id);
      if (!element) return;
      const box = element.getBoundingClientRect();
      if (event.clientY > box.top && event.clientY < box.bottom) to = index;
    });
    if (to !== from) move(from, to);
  };


  /* --- the assistant (§10.1 stages B and C) ----------------------------- */

  /**
   * One utterance to per-option fields, bound by index. Only ever *fills*:
   * a field the picker has already typed into is left exactly as it is, so
   * the assistant can never undo someone's correction (§7.1 P5).
   */
  const structure = useCallback(
    async (text: string) => {
      const options = draft.options.filter((option) => option.url);
      if (options.length === 0) return;
      setThinking('structure');
      setAiNote(null);
      try {
        const response = await fetch('/api/options/structure', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            transcript: text,
            options: options.map((option, index) => ({
              index,
              url: option.aiUrl ?? option.url,
            })),
          }),
        });
        if (!response.ok) {
          setAiNote(t('ai.busy', draft.locale));
          return;
        }
        const filled = (await response.json()) as {
          question: string | null;
          options: { index: number; title: string | null; price: string | null; note: string | null }[];
          degraded?: string;
          message?: string;
        };
        if (filled.degraded) {
          setAiNote(filled.message ?? t('ai.busy', draft.locale));
          return;
        }
        setDraft((current) => {
          const next = current.options.map((option, index) => {
            const found = filled.options.find((one) => one.index === index);
            if (!found) return option;
            return {
              ...option,
              title: option.title.trim() || (found.title ?? ''),
              price: option.price.trim() || (found.price ?? ''),
              note: option.note.trim() || (found.note ?? ''),
              aiFilled:
                option.aiFilled ||
                Boolean(found.title && !option.title.trim()) ||
                Boolean(found.note && !option.note.trim()),
            };
          });
          return {
            ...current,
            question: current.question.trim() || (filled.question ?? ''),
            options: next,
          };
        });
      } catch {
        setAiNote(t('ai.busy', draft.locale));
      } finally {
        setThinking(null);
      }
    },
    [draft.locale, draft.options],
  );

  /** Fill every option that still has no title, from its photograph alone. */
  /**
   * Ask the model where the separate items are in one photograph. On demand
   * only: nothing here runs unless the picker taps for it, and a suggestion
   * stays a proposal until they confirm it (§10.3, §W17).
   */
  const suggestRegions = useCallback(
    async (option: DraftOption) => {
      setSuggesting(option.localId);
      try {
        const response = await fetch('/api/options/regions', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: option.aiUrl ?? option.url }),
        });
        if (!response.ok) {
          toast(t('ai.busy', draft.locale));
          return;
        }
        const answer = (await response.json()) as {
          regions: { label: string | null; x: number; y: number; w: number; h: number }[];
          degraded?: string;
          message?: string;
        };
        if (answer.degraded) {
          toast(answer.message ?? t('ai.busy', draft.locale));
          return;
        }
        if (answer.regions.length === 0) {
          toast('Nothing found in that one. Mark them yourself.');
          return;
        }
        setSuggested((before) => ({
          ...before,
          [option.localId]: answer.regions.map((one) => ({
            id: newRegionId(),
            label: one.label,
            source: 'ai' as const,
            x: one.x,
            y: one.y,
            w: one.w,
            h: one.h,
          })),
        }));
      } catch {
        toast(t('ai.busy', draft.locale));
      } finally {
        setSuggesting(null);
      }
    },
    [draft.locale, toast],
  );

  const describeMissing = useCallback(async () => {
    const blanks = draft.options.filter(
      (option) => option.url && !option.title.trim(),
    );
    if (blanks.length === 0) return;
    setThinking('describe');
    setAiNote(null);
    let filled = 0;
    for (const option of blanks) {
      try {
        const response = await fetch('/api/options/describe', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: option.aiUrl ?? option.url }),
        });
        if (!response.ok) continue;
        const answer = (await response.json()) as {
          title: string | null;
          note: string | null;
          degraded?: string;
          message?: string;
        };
        if (answer.degraded) {
          setAiNote(answer.message ?? t('ai.busy', draft.locale));
          break;
        }
        if (!answer.title) continue;
        filled += 1;
        patchOption(option.localId, {
          title: answer.title,
          note: option.note.trim() || (answer.note ?? ''),
          aiFilled: true,
        });
      } catch {
        // One photo failing must not stop the rest.
      }
    }
    if (filled === 0 && !aiNote) setAiNote(t('ai.busy', draft.locale));
    setThinking(null);
  }, [aiNote, draft.locale, draft.options, patchOption]);

  /* --- creating the session (§7.1 P9) ----------------------------------- */

  const ready =
    draft.options.length >= MIN_OPTIONS &&
    draft.options.every((option) => option.url && !option.failed) &&
    busy === 0;

  const create = useCallback(async () => {
    if (!ready || creating) return;
    setCreating(true);
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: draft.question.trim() || t('compose.question.default'),
          mode: draft.mode,
          locale: draft.locale,
          options: draft.options.map((option, index) => ({
            index,
            url: option.url,
            width: option.width,
            height: option.height,
            title: option.title.trim() || null,
            price: option.price.trim() || null,
            note: option.note.trim() || null,
            aiFilled: option.aiFilled,
            regions: option.regions,
          })),
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        toast(problem?.error?.message ?? t('err.generic'), 'warn');
        setCreating(false);
        return;
      }
      const made = (await response.json()) as {
        id: string;
        ownerKey: string;
        url: string;
      };
      rememberOwned({
        id: made.id,
        ownerKey: made.ownerKey,
        question: draft.question.trim() || t('compose.question.default'),
        at: Date.now(),
      });
      clearDraft();
      router.push(`/s/${made.id}?k=${made.ownerKey}&new=1`);
    } catch {
      toast(t('err.generic'), 'warn');
      setCreating(false);
    }
  }, [creating, draft, ready, router, toast]);

  /* --- render ------------------------------------------------------------ */

  const count = draft.options.length;

  return (
    <>
      <header className="bar">
        <div className="wrap row" style={{ justifyContent: 'space-between' }}>
          <Link className="mark" href="/">
            picksy
          </Link>
          <LocaleToggle
            locale={draft.locale}
            onChange={(locale) => patch({ locale })}
          />
        </div>
      </header>

      <main
        className="wrap stack compose"
        lang={draft.locale}
        dir={isRtl(draft.locale) ? 'rtl' : 'ltr'}
      >
        <h1 className="compose-head">{t('cta.primary', draft.locale)}</h1>

        <input
          ref={cameraInput}
          type="file"
          accept={ACCEPT}
          capture="environment"
          className="sr-only"
          onChange={(event) => {
            if (event.target.files) void addFiles(event.target.files);
            event.target.value = '';
          }}
        />
        <input
          ref={galleryInput}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          onChange={(event) => {
            if (event.target.files) void addFiles(event.target.files);
            event.target.value = '';
          }}
        />

        {count >= 1 ? (
          <section className="panel stack voice">
            <MicButton
              locale={draft.locale}
              busy={thinking === 'structure'}
              onText={(text) => {
                setTranscript(text);
                void structure(text);
              }}
              onError={(message) => toast(message, 'warn')}
            />
            {transcript ? (
              <p className="small muted transcript">{transcript}</p>
            ) : null}
            {draft.options.some(
              (option) => option.url && !option.title.trim(),
            ) ? (
              <button
                type="button"
                className="btn"
                onClick={() => void describeMissing()}
                disabled={thinking !== null}
              >
                {thinking === 'describe' ? (
                  <Spinner size={18} />
                ) : (
                  <Sparkle size={18} />
                )}
                {t('compose.ai', draft.locale)}
              </button>
            ) : null}
            {aiNote ? <p className="small field-hint">{aiNote}</p> : null}
          </section>
        ) : null}

        {count === 0 ? (
          <DropZone
            locale={draft.locale}
            onFiles={(files) => void addFiles(files)}
            onCamera={() => cameraInput.current?.click()}
            onGallery={() => galleryInput.current?.click()}
          />
        ) : (
          <>
            <ul className="rows" onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
              {draft.options.map((option, index) => (
                <li
                  key={option.localId}
                  className={dragging === option.localId ? 'orow orow-lifted' : 'orow'}
                  ref={(element) => {
                    if (element) rows.current.set(option.localId, element);
                    else rows.current.delete(option.localId);
                  }}
                >
                  <div
                    className="orow-shot"
                    onPointerDown={(event) => onPointerDown(event, option.localId)}
                    aria-hidden="true"
                  >
                    {option.url ? (
                      <NextImage
                        src={option.url}
                        alt=""
                        fill
                        sizes="96px"
                        unoptimized={option.url.startsWith('data:')}
                      />
                    ) : option.failed ? (
                      <span className="orow-failed">!</span>
                    ) : (
                      <Spinner size={20} />
                    )}
                    <span className="orow-index nums">{index + 1}</span>
                  </div>

                  <div className="orow-fields">
                    <Field
                      label={`Option ${index + 1} title`}
                      labelHidden
                      placeholder={`Option ${index + 1}`}
                      value={option.title}
                      maxLength={60}
                      onChange={(event) =>
                        patchOption(option.localId, { title: event.target.value })
                      }
                    />
                    <div className="orow-pair">
                      <Field
                        label={`Option ${index + 1} price`}
                        labelHidden
                        placeholder="Price"
                        inputMode="text"
                        value={option.price}
                        maxLength={24}
                        onChange={(event) =>
                          patchOption(option.localId, { price: event.target.value })
                        }
                      />
                      <Field
                        label={`Option ${index + 1} note`}
                        labelHidden
                        placeholder="Note"
                        value={option.note}
                        maxLength={80}
                        onChange={(event) =>
                          patchOption(option.localId, { note: event.target.value })
                        }
                      />
                    </div>
                    {option.failed ? (
                      <button
                        type="button"
                        className="pill orow-retry"
                        onClick={retry}
                      >
                        {option.failed} Retry
                      </button>
                    ) : option.url ? (
                      <button
                        type="button"
                        className={
                          option.regions.length ? 'pill pill-live' : 'pill'
                        }
                        onClick={() => setMarking(option.localId)}
                      >
                        <Pin size={14} />
                        {option.regions.length
                          ? `${option.regions.length} marked`
                          : t('compose.regions', draft.locale)}
                      </button>
                    ) : null}
                  </div>

                  <div className="orow-controls">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove option ${index + 1}`}
                      onClick={() => removeOption(option.localId)}
                    >
                      <X size={18} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn orow-move"
                      aria-label={`Move option ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="icon-btn orow-move"
                      aria-label={`Move option ${index + 1} down`}
                      disabled={index === count - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      ↓
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {count < MAX_OPTIONS ? (
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  onClick={() => cameraInput.current?.click()}
                >
                  <Camera size={18} /> {t('compose.camera', draft.locale)}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => galleryInput.current?.click()}
                >
                  <Plus size={18} /> {t('compose.gallery', draft.locale)}
                </button>
              </div>
            ) : null}
          </>
        )}

        <div className="panel stack">
          <Field
            label={t('compose.question', draft.locale)}
            placeholder={t('compose.question.default')}
            value={draft.question}
            maxLength={90}
            onChange={(event) => patch({ question: event.target.value })}
          />
          <fieldset className="modes">
            <legend className="field-label">Who is this for?</legend>
            <div className="row">
              <ModeChip
                active={draft.mode === 'friends'}
                label="Friends and family"
                onClick={() => patch({ mode: 'friends' })}
              />
              <ModeChip
                active={draft.mode === 'shop'}
                label="A customer"
                onClick={() => patch({ mode: 'shop' })}
              />
            </div>
            <p className="field-hint">
              {draft.mode === 'shop'
                ? 'The result comes back as an order line you can screenshot.'
                : 'The result comes back as a verdict card.'}
            </p>
          </fieldset>
        </div>
      </main>

      {marking
        ? (() => {
            const option = draft.options.find((one) => one.localId === marking);
            if (!option?.url) return null;
            const index = draft.options.indexOf(option);
            return (
              <RegionEditor
                url={option.url}
                width={option.width}
                height={option.height}
                regions={option.regions}
                optionLabel={option.title.trim() || `Option ${index + 1}`}
                onChange={(regions: Region[]) =>
                  patchOption(option.localId, { regions })
                }
                suggestions={suggested[option.localId]}
                suggesting={suggesting === option.localId}
                onSuggest={() => void suggestRegions(option)}
                onDone={() => setMarking(null)}
              />
            );
          })()
        : null}

      <div className="dock">
        <div className="dock-inner">
          {count < MIN_OPTIONS ? (
            <p className="small muted" style={{ textAlign: 'center' }}>
              {t('err.tooFew', draft.locale)}
            </p>
          ) : null}
          <button
            type="button"
            className="btn btn-primary btn-big"
            disabled={!ready || creating}
            onClick={() => void create()}
          >
            {creating ? <Spinner size={18} /> : null}
            {t('compose.submit', draft.locale)}
          </button>
        </div>
      </div>
    </>
  );
}

function ModeChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={active ? 'pill pill-live' : 'pill'}
      aria-pressed={active}
      onClick={onClick}
      style={{ minHeight: 36 }}
    >
      {label}
    </button>
  );
}

function LocaleToggle({
  locale,
  onChange,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
}) {
  return (
    <div className="row" role="group" aria-label="Language">
      <button
        type="button"
        className={locale === 'en' ? 'pill pill-live' : 'pill'}
        aria-pressed={locale === 'en'}
        onClick={() => onChange('en')}
      >
        en
      </button>
      <button
        type="button"
        className={locale === 'ur' ? 'pill pill-live' : 'pill'}
        aria-pressed={locale === 'ur'}
        onClick={() => onChange('ur')}
      >
        اردو
      </button>
    </div>
  );
}

function DropZone({
  locale,
  onFiles,
  onCamera,
  onGallery,
}: {
  locale: Locale;
  onFiles: (files: FileList) => void;
  onCamera: () => void;
  onGallery: () => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={over ? 'drop drop-over' : 'drop'}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files);
      }}
    >
      <ImageIcon size={32} />
      <p className="lead">{t('compose.empty', locale)}</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button type="button" className="btn btn-primary" onClick={onCamera}>
          <Camera size={18} /> {t('compose.camera', locale)}
        </button>
        <button type="button" className="btn" onClick={onGallery}>
          <ImageIcon size={18} /> {t('compose.gallery', locale)}
        </button>
      </div>
      <p className="small faint">JPEG, PNG, WebP or HEIC. Up to 8 MB each.</p>
    </div>
  );
}
