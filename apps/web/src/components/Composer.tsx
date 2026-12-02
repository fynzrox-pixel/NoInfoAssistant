import { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, FileText, Mic, Paperclip, Square, X } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import { clsx } from 'clsx';

interface Props {
  onSend: (content: string, attachments?: string[]) => void;
  disabled?: boolean;
  streaming?: boolean;
  onStop?: () => void;
  placeholder?: string;
}

export function Composer({ onSend, disabled, streaming, onStop, placeholder = 'Напишіть повідомлення…' }: Props) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [files, setFiles] = useState<Array<{ name: string; id: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast, settings } = useStore();

  const submit = useCallback(() => {
    const value = text.trim();
    if ((!value && !files.length) || disabled) return;
    onSend(value || 'Проаналізуй доданий файл.', files.map(f => f.id));
    setText(''); setFiles([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  }, [text, files, disabled, onSend]);

  const toggleVoice = () => {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) { toast('Ваш браузер не підтримує голосовий ввід. Спробуйте Chrome.', 'error'); return; }
    const rec = new Ctor();
    rec.lang = settings?.voice?.language ?? 'uk-UA';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let transcript = '';
      for (let i = 0; i < e.results.length; i++) transcript += e.results[i][0].transcript;
      setText(transcript);
    };
    rec.onerror = (e) => { toast(`Помилка розпізнавання: ${e.error}`, 'error'); setListening(false); };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(list).slice(0, 5)) {
        const r = await api.upload<{ file: { id: string; name: string } }>('/files/upload', file);
        setFiles(prev => [...prev, { id: r.file.id, name: r.file.name }]);
      }
      toast('Файл завантажено', 'success');
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  return (
    <div className={clsx('rounded-2xl border border-white/[0.09] bg-card/90 p-2.5 shadow-glow backdrop-blur-xl transition', (listening || files.length) && 'border-purple/50')}>
      {files.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2 px-1">
          {files.map(f => (
            <span key={f.id} className="flex items-center gap-1.5 rounded-lg border border-purple/25 bg-purple/10 px-2 py-1 text-xs text-accent">
              <FileText size={13} /><span className="max-w-[150px] truncate">{f.name}</span>
              <button onClick={() => setFiles(prev => prev.filter(x => x.id !== f.id))} className="ml-1 hover:text-white"><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-1.5">
        <input ref={fileRef} type="file" multiple className="hidden" accept=".pdf,.txt,.docx,.doc,.xlsx,.csv,.json,.xml,.md,.zip,.png,.jpg,.jpeg,.webp" onChange={e => void handleFiles(e.target.files)} />
        <button onClick={() => fileRef.current?.click()} disabled={uploading} title="Прикріпити файл" className="rounded-xl p-2.5 text-muted transition hover:bg-white/5 hover:text-accent disabled:opacity-40"><Paperclip size={19} /></button>
        <textarea
          ref={textareaRef} value={text} rows={1} placeholder={listening ? 'Слухаю…' : placeholder}
          onChange={e => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`; }}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
          className="max-h-[180px] min-h-[42px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] leading-6 text-white outline-none placeholder:text-muted/50"
        />
        <motion.button whileTap={{ scale: 0.9 }} onClick={toggleVoice} title="Голосовий ввід"
          className={clsx('rounded-xl p-2.5 transition', listening ? 'bg-red-500/20 text-red-400 animate-pulse' : 'text-muted hover:bg-white/5 hover:text-accent')}>
          <Mic size={19} />
        </motion.button>
        {streaming ? (
          <button onClick={onStop} title="Зупинити генерацію" className="rounded-xl bg-white/10 p-2.5 text-white transition hover:bg-white/20"><Square size={18} fill="currentColor" /></button>
        ) : (
          <motion.button whileTap={{ scale: 0.9 }} onClick={submit} disabled={disabled || (!text.trim() && !files.length) || uploading} title="Надіслати"
            className="rounded-xl bg-gradient-to-br from-purple to-blue p-2.5 text-white shadow-glow transition disabled:opacity-30"><ArrowUp size={19} /></motion.button>
        )}
      </div>
    </div>
  );
}
