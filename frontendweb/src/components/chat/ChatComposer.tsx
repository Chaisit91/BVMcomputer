import { forwardRef, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FiPaperclip, FiSend, FiX } from 'react-icons/fi';
import { cn } from '../../lib/cn';

const MAX_LENGTH = 1000;
const MAX_HEIGHT_PX = 120;
const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
// Matches Backend-web's chatAttachmentUpload allow-list exactly.
const ACCEPTED_FILE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,application/pdf';

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (text: string, files: File[]) => void;
  disabled?: boolean;
}

/** Message input: Enter sends, Shift+Enter adds a line; grows with its content up to ~5 lines. */
export const ChatComposer = forwardRef<HTMLTextAreaElement, ChatComposerProps>(({ value, onChange, onSend, disabled }, ref) => {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const canSend = !disabled && (value.trim().length > 0 || files.length > 0);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  const handlePickFiles = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    setFileError(null);
    const next = [...files];
    for (const file of Array.from(picked)) {
      if (next.length >= MAX_FILES) {
        setFileError(`แนบไฟล์ได้สูงสุด ${MAX_FILES} ไฟล์ต่อข้อความ`);
        break;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setFileError(`${file.name} มีขนาดเกิน 10MB`);
        continue;
      }
      next.push(file);
    }
    setFiles(next);
  };

  const removeFile = (index: number) => setFiles((prev) => prev.filter((_, i) => i !== index));

  const submit = () => {
    if (!canSend) return;
    onSend(value.trim(), files);
    setFiles([]);
    setFileError(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // isComposing: Thai/IME input confirms candidates with Enter — that must not send the message.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-slate-100 bg-white px-3 py-3">
      {(files.length > 0 || fileError) && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {files.map((file, index) => (
            <span
              key={`${file.name}-${index}`}
              className="flex max-w-[160px] items-center gap-1 rounded-full bg-slate-100 py-1 pl-2.5 pr-1.5 text-xs text-ink"
            >
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => removeFile(index)}
                aria-label={`นำ ${file.name} ออก`}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200"
              >
                <FiX size={11} aria-hidden="true" />
              </button>
            </span>
          ))}
          {fileError && <span className="text-xs text-red-500">{fileError}</span>}
        </div>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_TYPES}
          onChange={(e) => {
            handlePickFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          aria-label="แนบรูปภาพหรือไฟล์"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiPaperclip size={18} aria-hidden="true" />
        </button>
        <textarea
          ref={(node) => {
            innerRef.current = node;
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
          }}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={MAX_LENGTH}
          placeholder="พิมพ์ข้อความสอบถาม..."
          aria-label="พิมพ์ข้อความสอบถาม"
          className="max-h-[120px] min-h-[44px] flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base leading-snug text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand focus:bg-white sm:text-sm"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!canSend}
          aria-label="ส่งข้อความ"
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-colors',
            canSend ? 'bg-brand hover:bg-brand-dark' : 'cursor-not-allowed bg-slate-200 text-slate-400',
          )}
        >
          <FiSend size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
ChatComposer.displayName = 'ChatComposer';
