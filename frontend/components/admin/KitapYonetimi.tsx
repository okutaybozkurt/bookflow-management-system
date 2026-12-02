'use client'

import { useState, useRef, useMemo, useEffect, useCallback } from 'react'
import { Plus as PlusIcon, Minus as MinusIcon, Search as SearchIcon, Edit2 as EditIcon, Trash2 as TrashIcon, X as XIcon, Loader2 as LoaderIcon, Upload as UploadIcon, RotateCcw as RestoreIcon } from 'lucide-react'
import Image from 'next/image'
import { useApp } from '@/lib/store'
import { errorMessage } from '@/lib/api'
import { authorsApi, booksApi, categoriesApi } from '@/lib/services'

type Tab = 'list' | 'add' | 'edit'

export default function KitapYonetimi() {
  const { adminBooks: books, categories, authors, addToast, refreshCatalog } = useApp()
  const [tab, setTab] = useState<Tab>('list')
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [editingBook, setEditingBook] = useState<any>(null)
  const [isManualCategory, setIsManualCategory] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)

  const [form, setForm] = useState({
    title: '',
    author: '',
    price: '',
    stock: '',
    isbn: '',
    category: '',
    cover: '',
    description: '',
    isActive: true,
  })

  const filteredBooks = useMemo(() => {
    return books.filter(book => 
      book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.author.toLowerCase().includes(searchTerm.toLowerCase())
    )
  }, [books, searchTerm])

  const [stockUpdatingId, setStockUpdatingId] = useState<string | null>(null)

  // Silinmiş kitaplar: ayrı bir görünümde listelenir ve geri getirilebilir.
  const [showDeleted, setShowDeleted] = useState(false)
  const [deletedBooks, setDeletedBooks] = useState<any[]>([])
  const [deletedLoading, setDeletedLoading] = useState(false)

  const loadDeleted = useCallback(async () => {
    setDeletedLoading(true)
    try {
      setDeletedBooks(await booksApi.listDeleted())
    } catch (error) {
      addToast(errorMessage(error, 'Silinen kitaplar yüklenemedi.'), 'error')
    } finally {
      setDeletedLoading(false)
    }
  }, [addToast])

  useEffect(() => { if (showDeleted) loadDeleted() }, [showDeleted, loadDeleted])

  const handleRestore = async (book: any) => {
    try {
      await booksApi.restore(book.id)
      await Promise.all([refreshCatalog(), loadDeleted()])
      addToast(`"${book.title}" geri getirildi.`, 'success')
    } catch (error) {
      addToast(errorMessage(error, 'Kitap geri getirilemedi.'), 'error')
    }
  }

  const handleQuickStock = async (book: any, delta: number, e: React.MouseEvent) => {
    e.stopPropagation()
    const newStock = Math.max(0, book.stock + delta)
    if (newStock === book.stock) return

    setStockUpdatingId(book.id)
    try {
      await booksApi.update(book.id, {
        title: book.title,
        price: book.price.toString(),
        stock: newStock.toString(),
        isbn: book.isbn || '',
        description: book.description || '',
        author_id: book.authorId,
        category_id: book.categoryId,
        is_active: book.isActive,
      })
      await refreshCatalog()
      addToast(`"${book.title}" stoğu ${newStock} olarak güncellendi.`, 'success')
    } catch (err) {
      addToast(errorMessage(err, 'Stok güncellenemedi.'), 'error')
    } finally {
      setStockUpdatingId(null)
    }
  }

  const handleEdit = (book: any) => {
    setEditingBook(book)
    setCoverFile(null)
    setIsManualCategory(false)
    setForm({
      title: book.title,
      author: book.author,
      price: book.price.toString(),
      stock: book.stock.toString(),
      isbn: book.isbn || '',
      category: book.category,
      cover: book.cover,
      description: book.description || '',
      isActive: book.isActive,
    })
    setTab('edit')
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('Bu kitabı silmek istediğinize emin misiniz? (Sipariş geçmişi korunur.)')) return
    try {
      await booksApi.remove(id)
      await refreshCatalog()
      addToast('Kitap silindi.', 'success')
    } catch (error) {
      addToast(errorMessage(error, 'Silme işlemi başarısız.'), 'error')
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      addToast('Kapak görseli en fazla 2 MB olabilir.', 'error')
      return
    }
    // Dosya olduğu gibi backend'e yüklenir; burada yalnızca önizleme üretilir.
    setCoverFile(file)
    setForm({ ...form, cover: URL.createObjectURL(file) })
  }

  /** Yazar/kategori adı mevcutsa kimliğini kullanır, yoksa önce oluşturur. */
  const resolveAuthorId = async (name: string) => {
    const clean = name.trim()
    const found = authors.find((a) => a.name.toLowerCase() === clean.toLowerCase())
    return found ? found.id : (await authorsApi.create(clean)).id
  }
  const resolveCategoryId = async (name: string) => {
    const clean = name.trim()
    const found = categories.find((c) => c.name.toLowerCase() === clean.toLowerCase())
    return found ? found.id : (await categoriesApi.create(clean)).id
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!form.title.trim() || !form.author.trim() || !form.category.trim()) {
      addToast('Kitap adı, yazar ve kategori zorunludur.', 'error')
      return
    }

    try {
      setLoading(true)
      const input = {
        title: form.title.trim(),
        price: form.price,
        stock: form.stock,
        isbn: form.isbn.trim(),
        description: form.description,
        is_active: form.isActive,
        author_id: await resolveAuthorId(form.author),
        category_id: await resolveCategoryId(form.category),
        cover: coverFile,
      }

      if (tab === 'edit') await booksApi.update(editingBook.id, input)
      else await booksApi.create(input)

      await refreshCatalog()
      addToast(tab === 'edit' ? 'Güncelleme başarılı!' : 'Kitap eklendi!', 'success')
      setTab('list')
      setEditingBook(null)
      setCoverFile(null)
    } catch (error) {
      // Doğrulama hataları (ör. "Bu ISBN numarasına sahip bir kitap zaten mevcut.") gösterilir.
      addToast(errorMessage(error, 'İşlem başarısız.'), 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Kitap Yönetimi</h1>
          <p className="text-sm text-muted-foreground">{filteredBooks.length} kitap listeleniyor</p>
        </div>
        <button
          onClick={() => {
            if (tab !== 'list') {
              setTab('list')
              setEditingBook(null)
              setIsManualCategory(false)
            } else {
              setTab('add')
              setCoverFile(null)
              setForm({ title: '', author: '', price: '', stock: '', isbn: '', category: '', cover: '', description: '', isActive: true })
              setIsManualCategory(false)
            }
          }}
          className={`flex items-center gap-2 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${tab === 'list' ? 'bg-primary' : 'bg-destructive'}`}
        >
          {tab === 'list' ? <PlusIcon className="w-4 h-4" /> : <XIcon className="w-4 h-4" />}
          {tab === 'list' ? 'Yeni Kitap Ekle' : 'İptal'}
        </button>
      </div>

      {tab === 'list' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Kitap veya yazar ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-border rounded-lg text-sm outline-none focus:border-primary shadow-sm"
            />
          </div>
          <button
            onClick={() => setShowDeleted((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 border rounded-lg text-xs font-semibold transition-colors ${showDeleted ? 'bg-foreground text-background border-foreground' : 'bg-white border-border text-muted-foreground hover:bg-muted'}`}
          >
            <RestoreIcon className="w-3.5 h-3.5" /> {showDeleted ? 'Aktif kitaplara dön' : 'Silinenleri göster'}
          </button>
          </div>

          {showDeleted ? (
            <div className="bg-white rounded-xl border border-border overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-border text-xs text-muted-foreground">
                Silinen kitaplar vitrinde görünmez; geçmiş siparişler korunur. Geri getirdiğinizde kitap tekrar listelenir.
              </div>
              {deletedLoading ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">Yükleniyor...</p>
              ) : deletedBooks.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">Silinmiş kitap yok.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {deletedBooks.filter((b) => !searchTerm || b.title.toLowerCase().includes(searchTerm.toLowerCase()) || b.author.toLowerCase().includes(searchTerm.toLowerCase())).map((b) => (
                    <li key={b.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-foreground">{b.title}</p>
                        <p className="text-xs text-muted-foreground">{b.author} · ₺{b.price.toFixed(2)} · stok {b.stock}</p>
                      </div>
                      <button onClick={() => handleRestore(b)} className="flex items-center gap-1.5 text-xs font-semibold text-primary border border-primary/30 hover:bg-primary/10 px-3 py-1.5 rounded-md transition-colors">
                        <RestoreIcon className="w-3.5 h-3.5" /> Geri Getir
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
          <div className="bg-white rounded-xl border border-border overflow-hidden shadow-sm">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider">Kitap</th>
                  <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider">Kategori</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">Fiyat</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">Stok</th>
                  <th className="px-4 py-3 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBooks.map((book) => (
                  <tr 
                    key={book.id} 
                    onClick={() => handleEdit(book)}
                    className="hover:bg-muted/30 transition-colors cursor-pointer group"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-14 rounded-md overflow-hidden bg-muted shrink-0 relative shadow-sm border border-border">
                          <Image src={book.cover} alt={book.title} fill className="object-cover" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                            {book.title}
                            {!book.isActive && <span className="ml-2 align-middle px-1.5 py-0.5 rounded bg-zinc-200 text-[10px] font-bold text-zinc-600">Satışta değil</span>}
                          </p>
                          <p className="text-xs text-muted-foreground">{book.author}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded bg-muted text-[10px] font-bold text-muted-foreground">{book.category}</span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-foreground">₺{book.price.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-sm" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5 bg-muted/40 border border-border rounded-lg p-1">
                        <button
                          type="button"
                          disabled={book.stock <= 0 || stockUpdatingId === book.id}
                          onClick={(e) => handleQuickStock(book, -1, e)}
                          title="Stoğu 1 azalt"
                          className="w-6 h-6 flex items-center justify-center rounded hover:bg-white text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                        >
                          <MinusIcon className="w-3 h-3" />
                        </button>
                        <span className={`w-10 text-center font-bold text-xs ${book.stock === 0 ? 'text-red-600' : 'text-foreground'}`}>
                          {stockUpdatingId === book.id ? '...' : book.stock === 0 ? 'Yok' : book.stock}
                        </span>
                        <button
                          type="button"
                          disabled={stockUpdatingId === book.id}
                          onClick={(e) => handleQuickStock(book, 1, e)}
                          title="Stoğu 1 artır"
                          className="w-6 h-6 flex items-center justify-center rounded hover:bg-white text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                        >
                          <PlusIcon className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleEdit(book) }}
                          aria-label={`${book.title} düzenle`}
                          className="p-1.5 hover:bg-primary/10 rounded-md text-primary transition-colors"
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => handleDelete(book.id, e)}
                          aria-label={`${book.title} sil`}
                          className="p-1.5 hover:bg-destructive/10 rounded-md text-destructive transition-colors"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-8 animate-in slide-in-from-bottom-4 duration-300">
          <div className="md:col-span-1 space-y-4">
            <label className="block text-xs font-bold uppercase text-muted-foreground">Kitap Kapağı</label>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="aspect-[3/4] bg-muted/30 border-2 border-dashed border-border rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all overflow-hidden relative group"
            >
              {form.cover ? (
                <Image src={form.cover} alt="Preview" fill className="object-cover" />
              ) : (
                <div className="text-center">
                  <UploadIcon className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">Görsel Seç</p>
                </div>
              )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
          </div>

          <div className="md:col-span-2 bg-white rounded-2xl border border-border p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-1 gap-4">
              <input placeholder="Kitap Adı *" className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary" value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <input placeholder="Yazar *" className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary" value={form.author} onChange={e => setForm({...form, author: e.target.value})} />
                
                <select 
                  className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary bg-white appearance-none cursor-pointer"
                  value={isManualCategory ? "Yeni Kategori" : form.category}
                  onChange={e => {
                    if (e.target.value === "Yeni Kategori") {
                      setIsManualCategory(true)
                      setForm({...form, category: ''})
                    } else {
                      setIsManualCategory(false)
                      setForm({...form, category: e.target.value})
                    }
                  }}
                >
                  <option value="" disabled>Kategori Seçin *</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                  <option value="Yeni Kategori">+ Yeni Kategori Ekle (Elle Yaz)</option>
                </select>
              </div>

              {isManualCategory && (
                <input 
                  placeholder="Yeni Kategori Adı *" 
                  className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary animate-in fade-in slide-in-from-top-1 bg-primary/5 font-bold" 
                  value={form.category}
                  onChange={e => setForm({...form, category: e.target.value})} 
                />
              )}

              <div className="grid grid-cols-3 gap-4">
                <input type="number" step="0.01" placeholder="Fiyat *" className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary" value={form.price} onChange={e => setForm({...form, price: e.target.value})} />
                <input type="number" placeholder="Stok *" className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})} />
                <input placeholder="ISBN" className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary" value={form.isbn} onChange={e => setForm({...form, isbn: e.target.value})} />
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.isActive} onChange={e => setForm({...form, isActive: e.target.checked})} className="w-4 h-4 accent-[oklch(0.68_0.19_46)]" />
                Satışta (kapatılırsa müşteri vitrininde görünmez)
              </label>
              <textarea rows={4} placeholder="Açıklama" className="w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary resize-none" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
            </div>
            <div className="flex gap-4 pt-4">
              <button type="submit" disabled={loading} className="flex-1 bg-primary text-white font-bold py-4 rounded-xl shadow-lg disabled:opacity-50 flex justify-center items-center gap-2 hover:bg-primary/90 transition-colors">
                {loading ? <LoaderIcon className="w-5 h-5 animate-spin" /> : (tab === 'edit' ? <EditIcon className="w-5 h-5" /> : <PlusIcon className="w-5 h-5" />)}
                {tab === 'edit' ? 'Değişiklikleri Kaydet' : 'Kitabı Ekle'}
              </button>
              <button 
                type="button" 
                onClick={() => {
                  setTab('list')
                  setEditingBook(null)
                }} 
                className="px-10 py-4 border border-border rounded-xl font-bold hover:bg-muted transition-colors"
              >
                İptal
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}
