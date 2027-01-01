// How strong the shop's CPUs and graphics cards are, relative to each other, so the rule-based
// upgrade advice (ruleUpgrade.ts) suggests stronger parts rather than dearer ones.
//
// The numbers are approximate, rounded from the general picture of published reviews: good enough to
// order models and to see whether a step is worth paying for, not to quote to a customer. A model that
// isn't here has no score and is never recommended; add a line when the shop starts selling one.

/** Ryzen 5 5600 = 100. gaming: games held back by the CPU; multi: rendering, encoding, many programs. */
const CPU_SCORES: [RegExp, { gaming: number; multi: number }][] = [
  [/9950X3D2/, { gaming: 176, multi: 390 }],
  [/9950X3D/, { gaming: 174, multi: 380 }],
  [/9900X\b/, { gaming: 138, multi: 290 }],
  [/9850X3D/, { gaming: 180, multi: 210 }],
  [/9800X3D/, { gaming: 175, multi: 205 }],
  [/7800X3D/, { gaming: 158, multi: 165 }],
  [/7700X3D/, { gaming: 148, multi: 155 }],
  [/8700F/, { gaming: 112, multi: 158 }],
  [/7500F/, { gaming: 122, multi: 125 }],
  [/8500G/, { gaming: 98, multi: 105 }],
  [/5700X\b/, { gaming: 102, multi: 128 }],
  [/5600GT/, { gaming: 89, multi: 99 }],
  [/5600G\b/, { gaming: 87, multi: 97 }],
  [/5600\b/, { gaming: 100, multi: 100 }],
  [/5500GT/, { gaming: 83, multi: 95 }],
  [/5500\b/, { gaming: 85, multi: 93 }],
  [/14900K/, { gaming: 152, multi: 350 }],
  [/14700K/, { gaming: 148, multi: 320 }],
  [/14700F?\b/, { gaming: 140, multi: 290 }],
  [/12700/, { gaming: 124, multi: 200 }],
  [/14400/, { gaming: 113, multi: 145 }],
  [/12400/, { gaming: 108, multi: 108 }],
  [/14100/, { gaming: 104, multi: 80 }],
  [/ULTRA 7 270K/, { gaming: 148, multi: 350 }],
  [/ULTRA 5 250K/, { gaming: 140, multi: 260 }],
  [/ULTRA 5 225/, { gaming: 115, multi: 160 }],
]

/** GeForce RTX 5060 = 100. Some chips come with more memory as a faster model of its own. */
const GPU_SCORES: [RegExp, number][] = [
  [/RTX\s*5080/, 230],
  [/RTX\s*5070\s*TI/, 200],
  [/RX\s*9070\s*XT/, 195],
  [/RTX\s*5070/, 160],
  [/RX\s*9070\s*GRE/, 150],
  [/RTX\s*5060\s*TI.*\b16\s*GB?\b/, 120],
  [/RTX\s*5060\s*TI/, 115],
  [/RX\s*9060\s*XT.*\b16\s*GB?\b/, 114],
  [/RX\s*9060\s*XT/, 104],
  [/RTX\s*5060/, 100],
  [/RX\s*7600/, 84],
  [/RTX\s*5050/, 80],
  [/RTX\s*3060/, 78],
  [/RTX\s*3050.*\b8\s*GB?\b/, 52],
  [/RTX\s*3050/, 42],
  [/RX\s*6500\s*XT/, 33],
]

export function cpuScore(name: string): { gaming: number; multi: number } | undefined {
  return CPU_SCORES.find(([model]) => model.test(name.toUpperCase()))?.[1]
}

export function gpuScore(name: string): number | undefined {
  // Workstation cards ("RTX PRO 5000") are another product line.
  if (/RTX\s*PRO/i.test(name)) return undefined
  return GPU_SCORES.find(([model]) => model.test(name.toUpperCase()))?.[1]
}
