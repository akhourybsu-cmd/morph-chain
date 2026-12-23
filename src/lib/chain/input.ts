// A keyboard draft is a prefix. A tile draft is a set of replacements.
// Keep the two editing models separate so Backspace undoes the right letter.
export type ChainInput = { draft: string; position: number | null; replacements: number[] };
export const clearInput: ChainInput = { draft: "", position: null, replacements: [] };

export function chooseTile(input: ChainInput, position: number, current: string, ready: boolean): ChainInput {
  if (input.position === position) return { ...input, position: null };
  if (input.draft.length !== current.length) return { ...clearInput, position };
  const changed = [...input.draft].flatMap((letter, i) => letter !== current[i] ? [i] : []);
  if (changed.length > (ready ? 2 : 1)) return { ...clearInput, position };
  return { ...input, position, replacements: input.replacements.length ? input.replacements : changed };
}

export function enterLetter(input: ChainInput, key: string, current: string, ready: boolean): ChainInput {
  const { position, draft, replacements } = input;
  if (position === null) {
    return { ...clearInput, draft: draft.length >= current.length ? key : draft + key };
  }
  const order = replacements.filter(i => i !== position);
  const chars = [...(draft || current)];
  chars[position] = key;
  if (key !== current[position]) order.push(position);
  // Selecting a third position on a charged board replaces the oldest edit.
  if (order.length > (ready ? 2 : 1)) {
    const reset = order.shift()!;
    chars[reset] = current[reset];
  }
  return { draft: order.length ? chars.join("") : "", replacements: order, position: null };
}

export function backspace(input: ChainInput, current: string): ChainInput {
  if (input.position !== null) return { ...input, position: null };
  if (!input.replacements.length) return { ...clearInput, draft: input.draft.slice(0, -1) };
  if (input.replacements.length === 1) return clearInput;
  const order = [...input.replacements];
  const index = order.pop()!;
  const chars = [...input.draft];
  chars[index] = current[index];
  return { draft: chars.join(""), replacements: order, position: null };
}
