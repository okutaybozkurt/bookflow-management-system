'use client'

import { useState, useRef, useMemo, useEffect, useCallback } from 'react'
import { Plus as PlusIcon, Minus as MinusIcon, Search as SearchIcon, Edit2 as EditIcon, Trash2 as TrashIcon, X as XIcon, Loader2 as LoaderIcon, Upload as UploadIcon, RotateCcw as RestoreIcon } from 'lucide-react'
import Image from 'next/image'
import { useApp } from '@/lib/store'
import { ApiError, errorMessage } from '@/lib/api'
import { authorsApi, booksApi, categoriesApi } from '@/lib/services'
import { useFieldErrors, type FieldErrorsApi } from '@/lib/useFieldErrors'
import { FieldError, FormErrorSummary } from '@/components/FormErrors'
import { cn } from '@/lib/utils'

type Tab = 'list' | 'add' | 'edit'

const emptyForm = {
  title: '',
  author: '',
  price: '',
  stock: '',
  isbn: '',
  category: '',
  cover: '',
  description: '',
  publisher: '',
  translator: '',
  originalTitle: '',
  bindingType: '',
  paperType: '',
  dimensions: '',
  pageCount: '',
  publishedYear: '',
  editionNumber: '',
  firstEditionYear: '',
  productCode: '',
  language: 'Türkçe',
}

type FormKey = keyof typeof emptyForm

const FORM_FIELDS = Object.keys(emptyForm) as FormKey[]

// API alan adı (snake_case) → form alanı. Aynı adı taşıyanlar (title, price, stock, isbn...) doğrudan eşlenir.
const API_ALIASES: Record<string, FormKey> = {
  author_id: 'author',
  category_id: 'category',
  original_title: 'originalTitle',
  binding_type: 'bindingType',
  paper_type: 'paperType',
  page_count: 'pageCount',
  published_year: 'publishedYear',
  edition_number: 'editionNumber',
  first_edition_year: 'firstEditionYear',
  product_code: 'productCode',
  cover_image: 'cover',
}

// Hata özetinde gösterilecek alan adları.
const FIELD_LABELS: Partial<Record<FormKey, string>> = {
  title: 'Kitap Adı', author: 'Yazar', category: 'Kategori', price: 'Fiyat', stock: 'Stok',
  isbn: 'ISBN', cover: 'Kapak Görseli', description: 'Açıklama', publisher: 'Yayınevi',
  translator: 'Çevirmen', originalTitle: 'Orijinal Adı', bindingType: 'Cilt Tipi', paperType: 'Kağıt Cinsi',
  dimensions: 'Boyut', pageCount: 'Sayfa Sayısı', publishedYear: 'Yayın Yılı', editionNumber: 'Baskı Sayısı',
  firstEditionYear: 'İlk Baskı Yılı', productCode: 'Ürün Kodu', language: 'Dil',
}

/** Yazar/kategori otomatik oluşturulurken gelen hatayı ilgili form alanına (author_id / category_id) taşır. */
async function asField<T>(apiField: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action()
  } catch (error) {
    if (error instanceof ApiError) {
      const messages = Object.values(error.errors).flat()
      throw new ApiError(error.status, error.message, { [apiField]: messages.length ? messages : [error.message] })
    }
    throw error
  }
}

// Öneri listeleri (alan serbest metindir; bunlar yalnızca yazarken önerilir).
const BINDING_OPTIONS = ['Karton Kapak', 'Ciltli', 'Şömizli', 'Ciltsiz', 'Spiralli']
const PAPER_OPTIONS = ['Kitap Kağıdı', '1. Hamur', '2. Hamur', 'Kuşe', 'Bulky', 'Enso']
const LANGUAGE_OPTIONS = ['Türkçe', 'İngilizce', 'Almanca', 'Fransızca', 'İspanyolca', 'Rusça']
const DIMENSION_OPTIONS = ['13,5 x 21,5', '15 x 22', '14 x 20', '16 x 24', '12 x 19.5']

const inputCls = 'w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary'

/**
 * Kalıcı etiketli form alanı: değer girildiğinde de hangi alan olduğu görünür.
 * Alan hatalıysa etiket kırmızıya döner ve hata mesajı alanın altında gösterilir.
 */
function Field({ label, name, fe, children }: {
  label: string
  name: FormKey
  fe: FieldErrorsApi<FormKey>
  children: React.ReactNode
}) {
  return (
    <div>
      <label
        htmlFor={fe.inputId(name)}
        className={cn('mb-1 block text-xs font-semibold text-muted-foreground', fe.has(name) && 'text-destructive')}
      >
        {label}
      </label>
      {children}
      <FieldError id={fe.errorId(name)} message={fe.error(name)} />
    </div>
  )
}

export default function KitapYonetimi() {
  const { adminBooks: books, categories, authors, addToast, refreshCatalog } = useApp()
  const [tab, setTab] = useState<Tab>('list')
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [editingBook, setEditingBook] = useState<any>(null)
  const [isManualCategory, setIsManualCategory] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)

  const [form, setForm] = useState(emptyForm)
  const [isActive, setIsActive] = useState(true)
  const fe = useFieldErrors<FormKey>({ fields: FORM_FIELDS, aliases: API_ALIASES, labels: FIELD_LABELS })

  /** Alanı günceller ve (varsa) hatasını temizler. */
  const setField = (key: FormKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    fe.clear(key)
  }

  /** Metin girdisine değer, değişiklik, kimlik, aria ve (hatalıysa) kırmızı stil bağlar. */
  const bind = (key: FormKey, base = inputCls) => ({
    ...fe.fieldProps(key),
    className: fe.fieldClass(key, base),
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField(key, e.target.value),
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
    fe.reset()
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
      publisher: book.publisher,
      translator: book.translator,
      originalTitle: book.originalTitle,
      bindingType: book.bindingType,
      paperType: book.paperType,
      dimensions: book.dimensions,
      pageCount: book.pageCount?.toString() ?? '',
      publishedYear: book.publishedYear?.toString() ?? '',
      editionNumber: book.editionNumber?.toString() ?? '',
      firstEditionYear: book.firstEditionYear?.toString() ?? '',
      productCode: book.productCode,
      language: book.language || 'Türkçe',
    })
    setIsActive(book.isActive)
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
      fe.setFieldErrors({ ...fe.errors, cover: 'Kapak görseli en fazla 2 MB olabilir.' })
      addToast('Kapak görseli en fazla 2 MB olabilir.', 'error')
      return
    }
    // Dosya olduğu gibi backend'e yüklenir; burada yalnızca önizleme üretilir.
    setCoverFile(file)
    setField('cover', URL.createObjectURL(file))
  }

  /** Yazar/kategori adı mevcutsa kimliğini kullanır, yoksa önce oluşturur. */
  const resolveAuthorId = async (name: string) => {
    const clean = name.trim()
    const found = authors.find((a) => a.name.toLowerCase() === clean.toLowerCase())
    return found ? found.id : (await asField('author_id', () => authorsApi.create(clean))).id
  }
  const resolveCategoryId = async (name: string) => {
    const clean = name.trim()
    const found = categories.find((c) => c.name.toLowerCase() === clean.toLowerCase())
    return found ? found.id : (await asField('category_id', () => categoriesApi.create(clean))).id
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // İstemci tarafı zorunlu alan kontrolleri: eksik alanlar kırmızı işaretlenir, ilkine odaklanılır.
    const price = Number(form.price)
    const stock = Number(form.stock)
    const valid = fe.validate({
      title: !form.title.trim() && 'Kitap adı zorunludur.',
      author: !form.author.trim() && 'Yazar zorunludur.',
      category: !form.category.trim() && (isManualCategory ? 'Yeni kategorinin adını yazın.' : 'Lütfen bir kategori seçin.'),
      price: form.price.trim() === '' ? 'Fiyat zorunludur.' : (Number.isNaN(price) || price < 0) && 'Fiyat 0 veya daha büyük bir sayı olmalıdır.',
      stock: form.stock.trim() === '' ? 'Stok zorunludur.' : (!Number.isInteger(stock) || stock < 0) && 'Stok 0 veya daha büyük bir tam sayı olmalıdır.',
    })
    if (!valid) {
      addToast('Lütfen kırmızı ile işaretli zorunlu alanları doldurun.', 'error')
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
        is_active: isActive,
        publisher: form.publisher.trim(),
        translator: form.translator.trim(),
        original_title: form.originalTitle.trim(),
        binding_type: form.bindingType.trim(),
        paper_type: form.paperType.trim(),
        dimensions: form.dimensions.trim(),
        page_count: form.pageCount,
        published_year: form.publishedYear,
        edition_number: form.editionNumber,
        first_edition_year: form.firstEditionYear,
        product_code: form.productCode.trim(),
        language: form.language.trim() || 'Türkçe',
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
      // Yeni yazar/kategori bu denemede oluşturulmuş olabilir: listeler yenilenmezse
      // tekrar denemede yeniden oluşturulmaya çalışılır ve "zaten var" hatası alınır.
      void refreshCatalog()
      // Doğrulama hataları (ör. "Bu ISBN numarasına sahip bir kitap zaten mevcut") ilgili alanın altında gösterilir.
      const onFields = fe.setFromError(error, 'İşlem başarısız.')
      addToast(onFields ? 'Kitap kaydedilemedi: işaretli alanları kontrol edin.' : errorMessage(error, 'İşlem başarısız.'), 'error')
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
              fe.reset()
              setForm(emptyForm)
              setIsActive(true)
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
                          <p className="text-xs text-muted-foreground">{book.author}{book.publisher && ` · ${book.publisher}`}</p>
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
        <form ref={fe.formRef} noValidate onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-8 animate-in slide-in-from-bottom-4 duration-300">
          <FormErrorSummary summary={fe.summary} className="md:col-span-3" />

          <div className="md:col-span-1 space-y-4">
            <label htmlFor={fe.inputId('cover')} className={cn('block text-xs font-bold uppercase text-muted-foreground', fe.has('cover') && 'text-destructive')}>Kitap Kapağı</label>
            <div 
              {...fe.fieldProps('cover')}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click() } }}
              className={cn(
                'aspect-[3/4] bg-muted/30 border-2 border-dashed border-border rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all overflow-hidden relative group outline-none focus-visible:border-primary',
                fe.has('cover') && 'border-destructive bg-destructive/5 ring-2 ring-destructive/20 hover:border-destructive',
              )}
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
            <FieldError id={fe.errorId('cover')} message={fe.error('cover')} />
            <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
          </div>

          <div className="md:col-span-2 bg-white rounded-2xl border border-border p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-1 gap-4">
              <Field label="Kitap Adı *" name="title" fe={fe}><input placeholder="ör. 1984" maxLength={255} {...bind('title')} /></Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Yazar *" name="author" fe={fe}><input placeholder="ör. George Orwell (yoksa oluşturulur)" {...bind('author')} /></Field>
                
                <Field label="Kategori *" name="category" fe={fe}>
                  <select 
                    {...(isManualCategory ? {} : fe.fieldProps('category'))}
                    className={fe.fieldClass('category', 'w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary bg-white appearance-none cursor-pointer')}
                    value={isManualCategory ? "Yeni Kategori" : form.category}
                    onChange={e => {
                      if (e.target.value === "Yeni Kategori") {
                        setIsManualCategory(true)
                        setField('category', '')
                      } else {
                        setIsManualCategory(false)
                        setField('category', e.target.value)
                      }
                    }}
                  >
                    <option value="" disabled>Kategori Seçin *</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                    <option value="Yeni Kategori">+ Yeni Kategori Ekle (Elle Yaz)</option>
                  </select>
                </Field>
              </div>

              {isManualCategory && (
                <input 
                  placeholder="Yeni Kategori Adı *" 
                  {...bind('category', 'w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary animate-in fade-in slide-in-from-top-1 bg-primary/5 font-bold')}
                />
              )}

              <div className="grid grid-cols-2 gap-4">
                <Field label="Liste Fiyatı (TL) *" name="price" fe={fe}><input type="number" step="0.01" min="0" placeholder="ör. 350" {...bind('price')} /></Field>
                <Field label="Stok *" name="stock" fe={fe}><input type="number" min="0" placeholder="ör. 25" {...bind('stock')} /></Field>
              </div>

              <p className="pt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Künye Bilgileri</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Yayınevi" name="publisher" fe={fe}><input placeholder="ör. Can Yayınları" maxLength={150} {...bind('publisher')} /></Field>
                <Field label="Çevirmen" name="translator" fe={fe}><input placeholder="ör. Salih Uçan" maxLength={150} {...bind('translator')} /></Field>
                <Field label="Orijinal Adı" name="originalTitle" fe={fe}><input placeholder="ör. Nineteen Eighty-Four" maxLength={255} {...bind('originalTitle')} /></Field>
                <Field label="ISBN / Barkod" name="isbn" fe={fe}><input placeholder="ör. 9786055457273" maxLength={20} {...bind('isbn')} /></Field>
                <Field label="Ürün Kodu" name="productCode" fe={fe}><input placeholder="ör. K266797" maxLength={30} {...bind('productCode')} /></Field>
                <Field label="Dil" name="language" fe={fe}><input list="book-language-options" placeholder="ör. Türkçe" maxLength={30} {...bind('language')} /></Field>
                <Field label="Sayfa Sayısı" name="pageCount" fe={fe}><input type="number" min="1" max="20000" placeholder="ör. 582" {...bind('pageCount')} /></Field>
                <Field label="Boyut (cm)" name="dimensions" fe={fe}><input list="book-dimension-options" placeholder="ör. 15 x 22" maxLength={30} {...bind('dimensions')} /></Field>
                <Field label="Cilt Tipi" name="bindingType" fe={fe}><input list="book-binding-options" placeholder="ör. Karton Kapak" maxLength={40} {...bind('bindingType')} /></Field>
                <Field label="Kağıt Cinsi" name="paperType" fe={fe}><input list="book-paper-options" placeholder="ör. Kitap Kağıdı" maxLength={40} {...bind('paperType')} /></Field>
                <Field label="Yayın Yılı" name="publishedYear" fe={fe}><input type="number" min="1000" max="2100" placeholder="ör. 2019" {...bind('publishedYear')} /></Field>
                <Field label="İlk Baskı Yılı" name="firstEditionYear" fe={fe}><input type="number" min="1000" max="2100" placeholder="ör. 1949" {...bind('firstEditionYear')} /></Field>
                <Field label="Baskı Sayısı" name="editionNumber" fe={fe}><input type="number" min="1" max="999" placeholder="ör. 1" {...bind('editionNumber')} /></Field>
              </div>
              <datalist id="book-language-options">{LANGUAGE_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
              <datalist id="book-dimension-options">{DIMENSION_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
              <datalist id="book-binding-options">{BINDING_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>
              <datalist id="book-paper-options">{PAPER_OPTIONS.map(o => <option key={o} value={o} />)}</datalist>

              <Field label="Açıklama" name="description" fe={fe}>
                <textarea rows={4} placeholder="Kitabın kısa tanıtımı" {...bind('description', 'w-full px-4 py-3 border border-border rounded-xl outline-none focus:border-primary resize-none')} />
              </Field>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} className="w-4 h-4 accent-[oklch(0.68_0.19_46)]" />
                Satışta (kapatılırsa müşteri vitrininde görünmez)
              </label>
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
                  fe.reset()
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
