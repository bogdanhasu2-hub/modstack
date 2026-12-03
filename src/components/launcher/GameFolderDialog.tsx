import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, FolderCog, FolderOpen, Loader2, Search, Sparkles, X } from "lucide-react";
import { useStore } from "../../store";
import { gameMeta } from "../../lib/games";

type Props = {
  game: string | null;
  onClose: () => void;
};

export function GameFolderDialog({ game, onClose }: Props) {
  const { settings, setGamePath, toast } = useStore();
  const [value, setValue] = useState("");
  const [detecting, setDetecting] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    setValue(game ? settings.gamePaths[game] ?? "" : "");
  }, [game, settings.gamePaths]);

  if (!game) return null;
  const meta = gameMeta(game);
  const Icon = meta.icon;

  const detect = async () => {
    if (!window.modstack?.detectGames) {
      toast("Автопоиск доступен в Windows-лаунчере", "info");
      return;
    }
    setDetecting(true);
    try {
      const result = await window.modstack.detectGames();
      const found = result.detected?.[game];
      if (found) {
        setValue(found);
        toast(`Нашли папку ${game}`, "success");
      } else {
        toast("Стандартная папка не найдена — выберите вручную", "info");
      }
    } catch {
      toast("Не удалось выполнить автопоиск", "info");
    } finally {
      setDetecting(false);
    }
  };

  const choose = async () => {
    if (!window.modstack?.pickGameFolder) {
      toast("Выбор папки доступен в Windows-лаунчере", "info");
      return;
    }
    try {
      const folder = await window.modstack.pickGameFolder(game, value.trim() || undefined);
      if (folder) setValue(folder);
    } catch {
      toast("Не удалось открыть выбор папки", "info");
    }
  };

  const open = async () => {
    if (!value.trim() || !window.modstack?.openGameFolder) return;
    setOpening(true);
    try {
      const result = await window.modstack.openGameFolder(value.trim());
      if (!result.ok) toast(result.error || "Папка не найдена", "info");
    } finally {
      setOpening(false);
    }
  };

  const save = () => {
    const next = value.trim();
    if (!next) return;
    setGamePath(game, next);
    toast(`Папка ${game} сохранена`, "success");
    onClose();
  };

  return (
    <Dialog.Root open={Boolean(game)} onOpenChange={(openNow) => { if (!openNow) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="l2-dialog-overlay" />
        <Dialog.Content className="l2-dialog" style={{ "--game": meta.accent } as React.CSSProperties}>
          <button className="l2-dialog-close" onClick={onClose} aria-label="Закрыть"><X size={17} /></button>
          <div className="l2-dialog-head">
            <span className="l2-dialog-icon"><Icon size={22} /></span>
            <div>
              <span className="l2-eyebrow">ПАПКА ИГРЫ</span>
              <Dialog.Title>{game}</Dialog.Title>
              <Dialog.Description>Укажите папку, где установлена игра. Лаунчер запомнит её для проверки установки и профиля.</Dialog.Description>
            </div>
          </div>
          <div className="l2-folder-preview">
            <FolderOpen size={19} />
            <span title={value || undefined}>{value ? value : "Папка пока не выбрана"}</span>
          </div>
          <label className="l2-field">
            <span>Путь к установленной игре</span>
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="C:\\Games\\Название игры"
              spellCheck={false}
            />
          </label>
          <div className="l2-dialog-tools">
            <button type="button" onClick={() => void detect()} disabled={detecting}>
              {detecting ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              {detecting ? "Ищем…" : "Найти автоматически"}
            </button>
            <button type="button" onClick={() => void choose()}><FolderCog size={15} /> Выбрать папку</button>
            <button type="button" onClick={() => void open()} disabled={!value.trim() || opening}>
              {opening ? <Loader2 size={15} className="spin" /> : <Search size={15} />} Открыть
            </button>
          </div>
          <div className="l2-dialog-note">Поддерживаются отдельные папки для каждой игры. Путь хранится в настройках профиля; сами файлы игры не загружаются и не синхронизируются.</div>
          <div className="l2-dialog-actions">
            <button type="button" className="l2-btn l2-btn-ghost" onClick={onClose}>Отмена</button>
            <button type="button" className="l2-btn l2-btn-primary" onClick={save} disabled={!value.trim()}>
              <Check size={15} /> Сохранить папку
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
