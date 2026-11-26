import { ClipboardPaste, PlaySquare } from 'lucide-react';

interface HeaderProps {
  onSelectTabShortcut: (tab: 'mp4' | 'mp3' | 'other') => void;
  onQuickPaste: () => void;
}

export function Header({ onSelectTabShortcut, onQuickPaste }: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1060px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#top"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F20A51]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F20A51] text-white">
            <PlaySquare className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight">Y3mate</span>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Điều hướng chính">
          <a
            href="#converter"
            onClick={() => onSelectTabShortcut('mp4')}
            className="whitespace-nowrap shrink-0 hover:text-[#C10841] hover:underline underline-offset-4 transition-colors"
          >
            Video MP4
          </a>
          <a
            href="#converter"
            onClick={() => onSelectTabShortcut('mp3')}
            className="whitespace-nowrap shrink-0 hover:text-[#C10841] hover:underline underline-offset-4 transition-colors"
          >
            Âm thanh MP3
          </a>
          <a
            href="#quality-tiers"
            className="whitespace-nowrap shrink-0 hover:text-[#C10841] hover:underline underline-offset-4 transition-colors"
          >
            Chất lượng
          </a>
          <a
            href="#guide"
            className="whitespace-nowrap shrink-0 hover:text-[#C10841] hover:underline underline-offset-4 transition-colors"
          >
            Hướng dẫn
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickPaste}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F20A51]"
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
            <span>Dán link nhanh</span>
          </button>
        </div>
      </div>
    </header>
  );
}
