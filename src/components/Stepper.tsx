"use client";

import { Minus, Plus, Trash } from "@phosphor-icons/react";
import { actions } from "@/lib/store";
import type { ListItem } from "@/lib/types";

const round = "press grid size-11 place-items-center rounded-full hover:bg-sunk";

export function Stepper({ item, name }: { item: ListItem; name: string }) {
  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        onClick={() => (item.qty > 1 ? actions.setQty(item.id, item.qty - 1) : actions.remove(item.id, name))}
        aria-label={item.qty > 1 ? `One less ${name}` : `Remove ${name}`}
        className={round}
      >
        {item.qty > 1 ? <Minus size={16} weight="bold" aria-hidden="true" /> : <Trash size={18} aria-hidden="true" />}
      </button>
      <span className="figures w-6 text-center font-semibold"><span className="sr-only">Quantity </span>{item.qty}</span>
      <button type="button" data-more onClick={() => actions.setQty(item.id, item.qty + 1)} aria-label={`One more ${name}`} className={round}>
        <Plus size={16} weight="bold" aria-hidden="true" />
      </button>
    </div>
  );
}
