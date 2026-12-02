'use client'

import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, Edit2, Trash2, Loader2, RotateCcw } from 'lucide-react'
import { useApp } from '@/lib/store'
import { errorMessage } from '@/lib/api'
import { usersApi, type ManagedUser } from '@/lib/services'
import { useFieldErrors } from '@/lib/useFieldErrors'
import { FieldError, FormErrorSummary } from '@/components/FormErrors'
import { cn } from '@/lib/utils'

type Role = 'customer' | 'admin'
const ROLE_LABEL: Record<Role, string> = { admin: 'Yönetici', customer: 'Müşteri' }
const EMPTY_FORM = { name: '', email: '', role: 'customer' as Role, password: '' }

type UserField = 'name' | 'email' | 'role' | 'password'
const USER_FIELDS: UserField[] = ['name', 'email', 'role', 'password']
const USER_LABELS: Record<UserField, string> = { name: 'Ad Soyad', email: 'Email', role: 'Rol', password: 'Şifre' }
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const inputBase =
  'w-full px-3 py-2.5 border border-border rounded-lg text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/30'
const labelBase = 'block text-xs font-semibold text-foreground mb-1.5'

export default function KullaniciYonetimi() {
  const { addToast, userId } = useApp()
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<ManagedUser | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  // Silinmiş kullanıcılar ayrı bir görünümdedir ve geri getirilebilir.
  const [showDeleted, setShowDeleted] = useState(false)
  const [deletedUsers, setDeletedUsers] = useState<ManagedUser[]>([])
  const fe = useFieldErrors<UserField>({ fields: USER_FIELDS, labels: USER_LABELS })

  /** Alanı günceller ve hatasını temizler. */
  const setField = <K extends UserField>(key: K, value: (typeof EMPTY_FORM)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    fe.clear(key)
  }
  const labelCls = (field: UserField) => cn(labelBase, fe.has(field) && 'text-destructive')

  const load = useCallback(async () => {
    try {
      const [active, deleted] = await Promise.all([
        usersApi.list(),
        usersApi.listDeleted().catch(() => [] as ManagedUser[]),
      ])
      setUsers(active)
      setDeletedUsers(deleted)
    } catch (error) {
      addToast(errorMessage(error, 'Kullanıcılar yüklenemedi.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => { load() }, [load])

  const filteredUsers = (showDeleted ? deletedUsers : users).filter(
    (user) =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // İstemci kontrolleri: eksik/hatalı alanlar kırmızı işaretlenir.
    const valid = fe.validate({
      name: !form.name.trim() && 'Ad soyad zorunludur.',
      email: !form.email.trim() ? 'Email zorunludur.' : !EMAIL_PATTERN.test(form.email.trim()) && 'Geçerli bir email adresi girin.',
      password: !editingUser && !form.password
        ? 'Yeni kullanıcı için şifre zorunludur.'
        : form.password !== '' && form.password.length < 8 && 'Şifre en az 8 karakter olmalıdır.',
    })
    if (!valid) return

    setSaving(true)
    try {
      if (editingUser) {
        await usersApi.update(editingUser.id, {
          name: form.name, email: form.email, role: form.role,
          ...(form.password ? { password: form.password } : {}),
        })
        addToast('Kullanıcı başarıyla güncellendi', 'success')
      } else {
        await usersApi.create({ ...form })
        addToast('Yeni kullanıcı başarıyla eklendi', 'success')
      }
      closeModal()
      await load()
    } catch (error) {
      // Doğrulama hataları (ör. e-posta zaten kayıtlı) ilgili alanın altında gösterilir.
      fe.setFromError(error, 'Kullanıcı kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  const handleRestore = async (user: ManagedUser) => {
    try {
      await usersApi.restore(user.id)
      addToast(`${user.name} geri getirildi.`, 'success')
      await load()
    } catch (error) {
      addToast(errorMessage(error, 'Kullanıcı geri getirilemedi.'), 'error')
    }
  }

  const handleEdit = (user: ManagedUser) => {
    setEditingUser(user)
    setForm({ name: user.name, email: user.email, role: user.role, password: '' })
    fe.reset()
    setShowAddModal(true)
  }

  const handleDelete = async (user: ManagedUser) => {
    try {
      await usersApi.remove(user.id)
      addToast('Kullanıcı başarıyla silindi', 'success')
      await load()
    } catch (error) {
      addToast(errorMessage(error, 'Kullanıcı silinemedi.'), 'error')
    } finally {
      setDeleteConfirm(null)
    }
  }

  const openNewUserModal = () => {
    setEditingUser(null)
    setForm(EMPTY_FORM)
    fe.reset()
    setShowAddModal(true)
  }

  const closeModal = () => {
    setShowAddModal(false)
    setEditingUser(null)
    setForm(EMPTY_FORM)
    fe.reset()
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Kullanıcı Yönetimi</h1>
          <p className="text-sm text-muted-foreground">
            {loading ? 'Yükleniyor...' : showDeleted ? `${deletedUsers.length} silinmiş kullanıcı` : `${users.length} kullanıcı listeleniyor`}
          </p>
        </div>
        <button
          onClick={openNewUserModal}
          className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Yeni Kullanıcı Ekle
        </button>
      </div>

      {/* Search */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Kullanıcı ara..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-border rounded-lg text-sm outline-none focus:border-primary"
          />
        </div>
        <button
          onClick={() => setShowDeleted((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-2 border rounded-lg text-xs font-semibold transition-colors ${showDeleted ? 'bg-foreground text-background border-foreground' : 'bg-white border-border text-muted-foreground hover:bg-muted'}`}
        >
          <RotateCcw className="w-3.5 h-3.5" /> {showDeleted ? 'Aktif kullanıcılara dön' : 'Silinenleri göster'}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-3">Ad Soyad</th>
              <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-3">Email</th>
              <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-3">Rol</th>
              <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-3 hidden sm:table-cell">Kayıt Tarihi</th>
              <th className="text-right text-xs font-semibold text-muted-foreground px-4 py-3 hidden md:table-cell">Sipariş</th>
              <th className="text-center text-xs font-semibold text-muted-foreground px-4 py-3">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {!loading && filteredUsers.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">{showDeleted ? 'Silinmiş kullanıcı yok.' : 'Kullanıcı bulunamadı.'}</td></tr>
            )}
            {filteredUsers.map((user) => (
              <tr key={user.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{user.name}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-sm text-muted-foreground">{user.email}</p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded-full ${
                      user.role === 'admin' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {ROLE_LABEL[user.role]}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground hidden sm:table-cell">{user.createdAt.slice(0, 10)}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground text-right hidden md:table-cell">{user.ordersCount}</td>
                <td className="px-4 py-3">
                  {showDeleted ? (
                    <div className="flex justify-center">
                      <button onClick={() => handleRestore(user)} className="flex items-center gap-1.5 text-xs font-semibold text-primary border border-primary/30 hover:bg-primary/10 px-3 py-1.5 rounded-md transition-colors">
                        <RotateCcw className="w-3.5 h-3.5" /> Geri Getir
                      </button>
                    </div>
                  ) : (
                  <div className="flex items-center justify-center gap-1">
                    <button
                      onClick={() => handleEdit(user)}
                      className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-primary/10 text-primary transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(user)}
                      disabled={user.id === userId}
                      title={user.id === userId ? 'Kendi hesabınızı silemezsiniz' : 'Sil'}
                      className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-red-50 text-red-500 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-xl font-bold text-foreground">
                {editingUser ? 'Kullanıcı Düzenle' : 'Yeni Kullanıcı Ekle'}
              </h2>
              <button
                onClick={closeModal}
                className="p-1 hover:bg-muted rounded-md transition-colors"
              >
                ✕
              </button>
            </div>

            <form ref={fe.formRef} noValidate onSubmit={handleSubmit} className="p-6 space-y-4">
              <FormErrorSummary summary={fe.summary} />
              <div>
                <label htmlFor={fe.inputId('name')} className={labelCls('name')}>Ad Soyad *</label>
                <input
                  type="text"
                  {...fe.fieldProps('name')}
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="Ad ve soyadı girin"
                  className={fe.fieldClass('name', inputBase)}
                />
                <FieldError id={fe.errorId('name')} message={fe.error('name')} />
              </div>

              <div>
                <label htmlFor={fe.inputId('email')} className={labelCls('email')}>Email *</label>
                <input
                  type="email"
                  {...fe.fieldProps('email')}
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="email@bookflow.com"
                  className={fe.fieldClass('email', inputBase)}
                />
                <FieldError id={fe.errorId('email')} message={fe.error('email')} />
              </div>

              <div>
                <label htmlFor={fe.inputId('role')} className={labelCls('role')}>Rol</label>
                <select
                  {...fe.fieldProps('role')}
                  value={form.role}
                  onChange={(e) => setField('role', e.target.value as Role)}
                  disabled={editingUser?.id === userId}
                  className={fe.fieldClass('role', 'w-full px-3 py-2.5 border border-border rounded-lg text-sm outline-none focus:border-primary bg-white disabled:opacity-60')}
                >
                  <option value="customer">Müşteri</option>
                  <option value="admin">Yönetici</option>
                </select>
                <FieldError id={fe.errorId('role')} message={fe.error('role')} />
              </div>

              <div>
                <label htmlFor={fe.inputId('password')} className={labelCls('password')}>
                  Şifre {editingUser ? <span className="font-normal text-muted-foreground">(değiştirmek istemiyorsanız boş bırakın)</span> : '*'}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  {...fe.fieldProps('password')}
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  placeholder="En az 8 karakter, harf ve rakam"
                  className={fe.fieldClass('password', inputBase)}
                />
                <FieldError id={fe.errorId('password')} message={fe.error('password')} />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-primary hover:bg-primary/90 text-white font-medium py-2.5 rounded-lg transition-colors text-sm disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingUser ? 'Güncelle' : 'Ekle'}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 border border-border hover:bg-muted text-foreground font-medium py-2.5 rounded-lg transition-colors text-sm"
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4">
            <div className="p-6 space-y-4">
              <h2 className="text-lg font-bold text-foreground">Emin misiniz?</h2>
              <p className="text-sm text-muted-foreground">
                <strong>{deleteConfirm.name}</strong> silinecek ve hesabına artık giriş yapılamayacak. Geçmiş siparişleri korunur.
              </p>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white font-medium py-2.5 rounded-lg transition-colors text-sm"
                >
                  Sil
                </button>
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 border border-border hover:bg-muted text-foreground font-medium py-2.5 rounded-lg transition-colors text-sm"
                >
                  İptal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
