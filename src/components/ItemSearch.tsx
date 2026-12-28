"use client";

import { CaretLeft, MagnifyingGlass, Plus, SquaresFour, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { AISLES, CATALOG, type Aisle, type CatalogItem } from "@/lib/catalog";
import { plural } from "@/lib/format";
import { itemKey } from "@/lib/parse";
import { search } from "@/lib/search";
import { actions } from "@/lib/store";
import type { ListItem } from "@/lib/types";
import { AisleIcon, ItemIcon } from "./ItemIcon";
import { Stepper } from "./Stepper";
import { button } from "./ui";

const SAMPLE = "milk\nbread\neggs\nrice\npasta\nsunflower oil\nbaked beans\n2x tuna\ntoilet paper";
const AISLE_IDS = Object.keys(AISLES) as Aisle[];
const linkStyle = "press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold hover:bg-sunk";

/** The open aisle lives in the address, so the phone's Back button closes it. */
function useOpenAisle(): Aisle | "all" | null {
  const hash = useSyncExternalStore(
    (changed) => {
      window.addEventListener("hashchange", changed);
      return () => window.removeEventListener("hashchange", changed);
    },
    () => window.location.hash,
    () => "",
  );
  if (hash === "#aisles") return "all";
  return AISLE_IDS.find((a) => hash === `#aisle-${a}`) ?? null;
}

export function ItemSearch({ items }: { items: ListItem[] }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const open = useOpenAisle();
  const listed = useMemo(() => new Map(items.map((i) => [itemKey(i.text), i])), [items]);
  const found = useMemo(() => search(draft), [draft]);
  const typing = draft.trim() !== "";
  const typedFirst = !!found.asTyped && found.first === found.asTyped;

  const clear = () => {
    setDraft("");
    setError("");
    field.current?.focus();
  };
  const addTyped = (text: string, qty = 1) => {
    if (actions.add(qty > 1 ? `${qty}x ${text}` : text, true)) clear();
    else setError("Type the name of a grocery, like “cheese”.");
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape" && draft) clear();
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addTyped(found.first ?? draft, found.several.length ? 1 : found.qty);
    }
  };
  /** A pasted list goes straight in, one item per line. */
  const onChange = (value: string) => {
    setError("");
    if (value.includes("\n") && actions.add(value, true)) setDraft("");
    else setDraft(value);
  };

  const asTyped = found.asTyped && (
    <Choice
      icon={<MagnifyingGlass size={22} aria-hidden="true" />}
      name={`“${found.asTyped}”`} detail="Look for these words in the shops"
      item={listed.get(itemKey(found.asTyped))} qty={found.qty} top={typedFirst}
      onAdd={() => actions.add(`${found.qty}x ${found.asTyped}`)}
    />
  );

  return (
    <div className="mt-4">
      <label htmlFor="item-search" className="font-semibold">Search for Groceries</label>
      <div className="mt-1.5 flex items-center rounded-full border-2 border-control bg-panel focus-within:border-ink focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
        <MagnifyingGlass size={22} weight="bold" aria-hidden="true" className="ml-4 shrink-0" />
        <textarea
          ref={field} id="item-search" name="item" rows={1} value={draft} autoComplete="off" autoCapitalize="none" enterKeyHint="done" placeholder="cheese, rice, 2 milk…"
          onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} onFocus={(e) => e.target.select()}
          aria-invalid={!!error} aria-describedby="item-search-help"
          className="h-13 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 leading-7 outline-none placeholder:text-ink-soft"
        />
        {draft && (
          <button type="button" onClick={clear} aria-label="Clear search" className="press mr-1 grid size-11 shrink-0 place-items-center rounded-full hover:bg-sunk">
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        )}
      </div>
      <p id="item-search-help" className="mt-2 text-sm text-ink-soft">
        {error ? <span className="font-semibold text-alert">{error}</span> : !typing && !items.length && !open ? "Type a grocery, pick an aisle below, or paste a whole list with one item per line." : null}
      </p>
      <p role="status" className="sr-only">
        {error || (typing && !found.several.length ? (found.items.length ? `${plural(found.items.length, "grocery", "groceries")} found` : "Nothing by that name in our aisles") : "")}
      </p>

      {typing ? (
        found.several.length ? (
          <ul aria-label="Search results" className="-mx-2">
            <Choice
              icon={<Plus size={22} aria-hidden="true" />} name={plural(found.several.length, "Item")} detail={found.several.join(", ")} qty={1} top
              label="Add All" onAdd={() => addTyped(draft)}
            />
          </ul>
        ) : (
          <>
            {!found.items.length && found.asTyped && <p className="mb-1">Not in our aisles, but you can still add it.</p>}
            <ul aria-label="Search results" className="-mx-2">
              {typedFirst && asTyped}
              {found.items.map((c, i) => (
                <GroceryChoice key={c.id} grocery={c} item={listed.get(c.id)} qty={found.qty} top={!typedFirst && i === 0} />
              ))}
              {!typedFirst && asTyped}
            </ul>
          </>
        )
      ) : open && open !== "all" ? (
        <AisleShelf key={open} aisle={open} listed={listed} />
      ) : open || !items.length ? (
        <nav aria-labelledby="aisles-title">
          <div className="flex min-h-11 items-center justify-between">
            <h2 id="aisles-title" className="font-semibold">Browse by Aisle</h2>
            {items.length > 0 && <a href="#your-list" className={`${linkStyle} -mr-3`}>Done</a>}
          </div>
          <ul className="mt-1 grid grid-cols-2 gap-2">
            {AISLE_IDS.map((a) => (
              <li key={a}>
                <a href={`#aisle-${a}`} className="press flex h-full min-h-14 items-center gap-2.5 rounded-panel bg-sunk px-3.5 py-2 leading-tight hover:bg-line">
                  <AisleIcon aisle={a} className="shrink-0" />
                  <span className="min-w-0">{AISLES[a]}</span>
                </a>
              </li>
            ))}
          </ul>
          {!items.length && <button type="button" onClick={() => actions.add(SAMPLE, true)} className={`${button.quiet} mt-4`}>Try a Sample List</button>}
        </nav>
      ) : (
        <a href="#aisles" className={button.quiet}>
          <SquaresFour size={20} aria-hidden="true" />
          Browse by Aisle
        </a>
      )}
    </div>
  );
}

function AisleShelf({ aisle, listed }: { aisle: Aisle; listed: Map<string, ListItem> }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <section aria-labelledby="aisle-title">
      <div className="-mx-3 flex items-center justify-between">
        <a href="#aisles" className={linkStyle}>
          <CaretLeft size={18} weight="bold" aria-hidden="true" />
          All Aisles
        </a>
        {listed.size > 0 && <a href="#your-list" className={linkStyle}>Done</a>}
      </div>
      <h2 id="aisle-title" ref={title} tabIndex={-1} className="display mt-1 scroll-mt-32 text-2xl outline-none">{AISLES[aisle]}</h2>
      <ul className="-mx-2 mt-1">
        {CATALOG.filter((c) => c.aisle === aisle).map((c) => (
          <GroceryChoice key={c.id} grocery={c} item={listed.get(c.id)} qty={1} />
        ))}
      </ul>
    </section>
  );
}

function GroceryChoice({ grocery, ...rest }: { grocery: CatalogItem; item?: ListItem; qty: number; top?: boolean }) {
  return (
    <Choice
      {...rest} icon={<ItemIcon itemKey={grocery.id} />} name={grocery.name} detail={grocery.size}
      onAdd={() => actions.add(`${rest.qty}x ${grocery.name}`)}
    />
  );
}

/** One thing to pick. Once it is on the list, the button makes way for its quantity. */
function Choice({ icon, name, detail, item, qty, top, label, onAdd }: {
  icon: ReactNode; name: string; detail: string; item?: ListItem; qty: number; top?: boolean; label?: string; onAdd: () => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  const pressed = useRef(false);
  const onList = !!item;
  // The pressed button is gone after a change, so hand its focus to the one that replaced it.
  useEffect(() => {
    if (pressed.current) row.current?.querySelector<HTMLElement>("[data-more]")?.focus({ preventScroll: true });
    pressed.current = false;
  }, [onList]);

  return (
    <li ref={row} onClickCapture={() => { pressed.current = true; }} className={`flex min-h-15 items-center gap-3 rounded-xl px-2 py-1.5 ${top ? "bg-sunk" : ""}`}>
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="leading-tight break-words">{name}</p>
        <p className="figures text-sm break-words text-ink-soft">{item ? <span className="font-semibold text-ink">On your list</span> : detail}</p>
      </div>
      {item ? (
        <Stepper item={item} name={name} />
      ) : (
        <button type="button" data-more onClick={onAdd} aria-label={label ? undefined : `Add ${qty > 1 ? `${qty} ` : ""}${name}`} className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-control bg-panel px-4 font-semibold whitespace-nowrap hover:bg-line">
          <Plus size={16} weight="bold" aria-hidden="true" />
          {label ?? (qty > 1 ? `Add ${qty}` : "Add")}
        </button>
      )}
    </li>
  );
}
