'use client'

import {
  BookOpen, BookMarked, FlaskConical, Landmark, Brain, Lightbulb,
  Wand2, Code2, UserRound, type LucideIcon,
} from 'lucide-react'
import { useApp } from '@/lib/store'

/** Kategori adına göre ikon; eşleşme yoksa genel kitap ikonu. */
const ICONS: [RegExp, LucideIcon][] = [
  [/klasik|roman/i, BookMarked],
  [/yaz[ıi]l[ıi]m|bilgisayar|kod/i, Code2],
  [/ki[şs]isel|geli[şs]im/i, Lightbulb],
  [/kurgu|fantas/i, Wand2],
  [/tarih/i, Landmark],
  [/psikoloji|felsefe/i, Brain],
  [/biyografi|an[ıi]/i, UserRound],
  [/bilim|fen/i, FlaskConical],
]
const COLORS = ['text-rose-500', 'text-blue-500', 'text-teal-500', 'text-violet-500', 'text-pink-500', 'text-amber-600', 'text-indigo-500', 'text-yellow-500', 'text-purple-500']

const iconFor = (name: string): LucideIcon => ICONS.find(([re]) => re.test(name))?.[1] ?? BookOpen

interface CategoryBarProps {
  activeCategory: string
  onCategoryChange: (category: string) => void
}

/**
 * Kategoriler veritabanından gelir. Sayılar vitrindeki (aktif) kitaplardan hesaplanır;
 * vitrinde kitabı olmayan kategori gösterilmez.
 */
export default function CategoryBar({ activeCategory, onCategoryChange }: CategoryBarProps) {
  const { categories, books } = useApp()

  const counts = new Map<string, number>()
  books.forEach((b) => counts.set(b.category, (counts.get(b.category) ?? 0) + 1))

  const items = [
    { label: 'Tümü', icon: BookOpen, color: 'text-primary', filterValue: 'Hepsi', count: books.length },
    ...categories
      .filter((c) => (counts.get(c.name) ?? 0) > 0)
      .map((c, i) => ({ label: c.name, icon: iconFor(c.name), color: COLORS[i % COLORS.length], filterValue: c.name, count: counts.get(c.name) ?? 0 })),
  ]

  return (
    <nav aria-label="Kategoriler" className="mb-6 rounded-2xl border border-border bg-white">
      <div className="flex items-center gap-2 overflow-x-auto px-2 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((cat) => {
          const Icon = cat.icon
          const isActive = activeCategory === cat.filterValue
          return (
            <button
              key={cat.filterValue}
              type="button"
              onClick={() => onCategoryChange(cat.filterValue)}
              aria-pressed={isActive}
              className={`relative flex shrink-0 flex-col items-center gap-1.5 rounded-xl border-2 px-4 py-2 transition-all ${
                isActive
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-transparent text-foreground hover:border-border hover:bg-muted'
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full ${
                  isActive ? 'bg-primary text-white' : 'bg-muted ' + cat.color
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="whitespace-nowrap text-xs font-medium">
                {cat.label} <span className="text-muted-foreground">({cat.count})</span>
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
