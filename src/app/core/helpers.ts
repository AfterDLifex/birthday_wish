export function qs<T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null {
  return root.querySelector(sel) as T | null;
}

export function qsa(sel: string, root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll(sel)) as HTMLElement[];
}

export function rnd(a: number, b: number): number {
  return Math.random() * (b - a) + a;
}

export function randInt(a: number, b: number): number {
  return Math.floor(rnd(a, b + 1));
}
