import { User, MoreVertical, Settings, FolderOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

export const MENU_ITEMS = [
  'Fichiers', 'Clients', 'Articles', 'Ventes',
  'Financier', 'Stocks', 'Statistiques', 'Importation',
] as const;

interface GescomNavbarProps {
  activeMenu?: string;
  onMenuClick?: (item: string) => void;
}

export function GescomNavbar({ activeMenu, onMenuClick }: GescomNavbarProps) {
  return (
    <div className="flex flex-col shrink-0 z-30 sticky top-0">
      {/* ─── Barre principale charcoal ─── */}
      <header className="bg-[#363636] text-white select-none shadow-md">
        <div className="flex items-center h-11 px-3 gap-2">

          {/* Logo */}
          <div className="flex items-center gap-2 mr-5 shrink-0">
            <span className="font-bold italic text-[1.15rem] tracking-tight text-white leading-none">
              Gescom<span className="text-[#4ecdc4]">'</span>fly
            </span>
            <FolderOpen className="h-4 w-4 text-gray-400" />
          </div>

          {/* Items de menu */}
          <nav className="flex items-center flex-1 overflow-x-auto scrollbar-none">
            {MENU_ITEMS.map(item => (
              <button
                key={item}
                onClick={() => onMenuClick?.(item)}
                className={cn(
                  'px-3 py-1.5 text-sm whitespace-nowrap transition-colors rounded-sm shrink-0',
                  activeMenu === item
                    ? 'bg-white/20 text-white font-medium'
                    : 'text-gray-300 hover:bg-white/10 hover:text-white',
                )}
              >
                {item}
              </button>
            ))}
          </nav>

          {/* Zone utilisateur */}
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <div className="flex items-center gap-2 px-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#4ecdc4]/60 bg-[#4ecdc4]/10 shrink-0">
                <User className="h-4 w-4 text-[#4ecdc4]" />
              </div>
              <div className="leading-none">
                <p className="text-[10px] text-[#4ecdc4] font-medium">Bonjour</p>
                <p className="text-xs text-white font-semibold">Administrateur</p>
              </div>
            </div>
            <button className="p-1.5 hover:bg-white/10 rounded transition-colors" aria-label="Menu">
              <MoreVertical className="h-4 w-4 text-gray-400" />
            </button>
            <button className="p-1.5 hover:bg-white/10 rounded transition-colors" aria-label="Paramètres">
              <Settings className="h-4 w-4 text-gray-400" />
            </button>
          </div>

        </div>
      </header>

      {/* ─── Barre identifiant société ─── */}
      <div className="bg-[#efefef] border-b border-gray-300 px-4 py-[3px]">
        <button className="text-[11px] text-gray-600 font-medium hover:text-gray-900 transition-colors">
          495191 – BASSE BAINERIE
        </button>
      </div>
    </div>
  );
}
