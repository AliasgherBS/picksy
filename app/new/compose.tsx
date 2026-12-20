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
import NextImage from 'next/image';
import { Camera, Image as ImageIcon, Pin, Plus, Spinner, X } from '@/components/icons';
import { RegionEditor } from '@/components/region-editor';
import { MicButton } from '@/components/mic-button';
import { useToast } from '@/components/toast';
import { Field } from '@/components/field';
import { t } from '@/lib/language.ts';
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

  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  /* --- draft (§7.1 P9) -------------------------------------------------- */

  useEffect(() => {
    const saved = loadDraft();
    if (saved) setDraft(saved);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft.options.length, toast, uploadMode],
  );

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
          <a className="mark" href="/">
            pixie
          </a>
          <LocaleToggle
            locale={draft.locale}
            onChange={(locale) => patch({ locale })}
          />
        </div>
      </header>

      <main className="wrap stack compose">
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
              onText={(text) => setTranscript(text)}
              onError={(message) => toast(message, 'warn')}
            />
            {transcript ? (
              <p className="small muted transcript">{transcript}</p>
            ) : null}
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
