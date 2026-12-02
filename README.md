<div align="center">
  <h1>KİTAPÜSSÜ</h1>
  <p><strong>Kitap Yönetim ve Satış Sistemi</strong></p>
</div>

---

## Proje Hakkında

**BookFlow – Kitap Satış ve Stok Yönetim Platformu**, çevrimiçi kitap satışı ve stok yönetimi için geliştirilmiş bir web uygulamasıdır. Müşteriler kitapları arayıp favorilerine ekler, yorum yapar ve sipariş verir; yöneticiler kitap, stok, kullanıcı ve siparişleri yönetir, satış raporlarını izler.

Uygulama birbirinden bağımsız iki katmandan oluşur ve yalnızca HTTP/JSON (REST API) ile haberleşir:
1. **Frontend (React / Next.js):** Müşteri vitrini (arama, sepet, favoriler, sipariş, profil, yorumlar) ve yönetim paneli.
2. **Backend (PHP / Laravel REST API):** Kimlik doğrulama (Sanctum), rol bazlı yetkilendirme, CRUD işlemleri, sipariş/stok iş kuralları, raporlar ve işlem kayıtları. Veriler MySQL'de tutulur.

Ayrıca platformda kural tabanlı bir Canlı Destek Botu bulunmaktadır.

## Teknoloji Paketi (Tech Stack)

Proje, güncel ve performanslı bir teknoloji yığını ile geliştirilmiştir. Aşağıdaki tabloda projede kullanılan temel teknolojiler listelenmiştir:

| Kategori | Teknolojiler |
| :--- | :--- |
| **Frontend** | React 19, Next.js 16 (yalnızca istemci), TypeScript |
| **UI & Stil** | Tailwind CSS 4, Radix UI, Lucide React, Recharts |
| **Durum Yönetimi** | React Context API & Custom Hooks |
| **Backend** | PHP 8.3+, Laravel 13 (REST API) |
| **Kimlik Doğrulama** | Laravel Sanctum (Bearer token), rol tabanlı yetkilendirme |
| **Veritabanı** | MySQL (Eloquent ORM, migration'lar) |
| **Test** | PHPUnit (backend feature testleri) |

## Ekran Görüntüleri

Projenin müşteri ve yönetim paneline ait ekran görüntüleri:

<table align="center">
  <tr>
    <td align="center">
      <strong>Ana Sayfa</strong><br/>
      <img src="frontend/public/main_page.png" alt="Ana Sayfa" width="400"/>
    </td>
    <td align="center">
      <strong>Admin Paneli - Dashboard</strong><br/>
      <img src="frontend/public/admin_dashboard.png" alt="Admin Dashboard" width="400"/>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <strong>Admin Paneli - Kitap Yönetimi</strong><br/>
      <img src="frontend/public/admin_books.png" alt="Admin Kitap Yönetimi" width="400"/>
    </td>
  </tr>
</table>

## Mimari

Proje, birbirinden bağımsız iki uygulamadan oluşur ve yalnızca HTTP/JSON (REST API) üzerinden haberleşir:

```
backend/    Laravel 13 REST API  (PHP 8.3+, MySQL, Laravel Sanctum)
frontend/   React (Next.js) arayüzü
docs/       ER diyagramı, MySQL şeması, mimari notlar
```

- Veritabanı mimarisi ve ER diyagramı: [docs/ER-DIYAGRAMI.md](docs/ER-DIYAGRAMI.md)
- Kod mimarisi, SOLID ve tasarım desenleri: [docs/MIMARI.md](docs/MIMARI.md)
- Ödev şartlarına uygunluk raporu (madde madde kanıtlı): [docs/UYGUNLUK.md](docs/UYGUNLUK.md)

Frontend'in kendi sunucu tarafı (API route'ları) yoktur; tüm veri Laravel API'sinden gelir. API adresi `frontend/.env.local` içindeki `NEXT_PUBLIC_API_URL` ile verilir.

## Backend Kurulumu (Laravel + MySQL)

Gereksinimler: PHP 8.3+, Composer, MySQL 8 (macOS: `brew install php composer mysql`).

```bash
mysql -u root -p -e "CREATE DATABASE bookflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"

cd backend
composer install
cp .env.example .env          # DB_USERNAME / DB_PASSWORD değerlerini düzenleyin
php artisan key:generate
php artisan migrate --seed   # tablolar + 2 hesap + başlangıç kitap kataloğu
php artisan storage:link      # kitap kapak görselleri için (kapaklar database/seeders/covers içinde, internet gerekmez)
php artisan test              # testleri çalıştırır
php artisan serve             # http://localhost:8000
```

### Swagger (API dokümantasyonu ve deneme arayüzü)

Backend çalışırken tarayıcıdan **http://localhost:8000/api/documentation** adresini açın. 47 uç nokta 12 grupta listelenir; her uç için istek/yanıt örnekleri ve durum kodları görünür, **Try it out** ile doğrudan denenebilir.

1. `POST /auth/login` ucunu açıp **Try it out → Execute** deyin (hazır örnek: `admin@bookflow.com` / `Admin1234`).
2. Dönen `token` değerini kopyalayıp sağ üstteki **Authorize** düğmesine yapıştırın.
3. Kilitli (🔒) uçlar artık çalışır; yönetici uçları için admin, müşteri uçları için müşteri hesabı kullanın.

Belge, `backend/app/OpenApi/` altındaki OpenAPI tanımlarından (`darkaonline/l5-swagger`) her istekte otomatik üretilir; ham JSON: `http://localhost:8000/docs?api-docs.json`. Arayüz dosyaları pakettedir, internet gerekmez.

### Başlangıç hesapları (seeder)

| Rol | E-posta | Şifre |
|---|---|---|
| Yönetici | admin@bookflow.com | Admin1234 |
| Müşteri | musteri@bookflow.com | Musteri1234 |

### REST API uç noktaları

Tüm uçlar `/api` altındadır. Kimlik gerektiren isteklerde `Authorization: Bearer <token>` başlığı kullanılır. Token 7 gün geçerlidir; giriş/kayıt dakikada 10 istekle sınırlıdır. Listeler `{ data, links, meta }` biçiminde sayfalanır.

**Herkese açık**

| Metot | Uç nokta | Açıklama |
|---|---|---|
| POST | `/auth/register` | Kayıt (her zaman müşteri) → 201 |
| POST | `/auth/login` | Giriş, token döner |
| GET | `/books` | Aktif kitaplar. Parametreler: `search`, `category_id`, `author_id`, `min_price`, `max_price`, `in_stock`, `sort` (`newest`, `price_asc`, `price_desc`, `title`, `popular`), `per_page` |
| GET | `/books/{id}` | Kitap detayı (ortalama puan, satış adedi) |
| GET | `/books/{id}/reviews` | Kitap yorumları |
| GET | `/categories`, `/authors` | Listeler (kitap sayısıyla) |

**Giriş yapmış kullanıcı**

| Metot | Uç nokta | Açıklama |
|---|---|---|
| POST | `/auth/logout` | Token'ı iptal eder |
| GET / PUT | `/me` | Profil görüntüleme / güncelleme (şifre değişimi mevcut şifre ister) |
| GET | `/favorites` | Favori kitaplar |
| POST / DELETE | `/favorites/{book}` | Favoriye ekle / çıkar |
| POST | `/books/{book}/reviews` | Yorum ekle (kitap başına tek yorum, aksi 409) |
| PUT / DELETE | `/reviews/{id}` | Yorumu güncelle (sahibi) / sil (sahibi veya yönetici) |
| GET | `/orders`, `/orders/{id}` | Yalnızca kendi siparişleri |
| POST | `/orders` | Sipariş ver: `{ items: [{ book_id, quantity }], shipping_address, coupon_code? }`; yanıtta `timeline` (durum çizelgesi) da gelir |
| POST | `/coupons/validate` | Sepet için kupon önizlemesi: `{ coupon_code, items }` → indirim, kargo, toplam (geçersizse 422) |
| POST | `/orders/{id}/cancel` | Bekleyen siparişi iptal et (stok iade edilir) |

**Yönetici (`/admin`, yalnızca admin rolü)**

| Metot | Uç nokta | Açıklama |
|---|---|---|
| GET | `/admin/books`, `/admin/books/{id}` | Pasif ve (`with_trashed=1`) silinmiş kitaplar dahil |
| POST | `/admin/books` | Kitap ekle (JSON veya kapak dosyası için `multipart/form-data`, alan: `cover`). Künye alanları isteğe bağlıdır: `publisher` (yayınevi), `translator` (çevirmen), `original_title`, `binding_type` (cilt tipi), `paper_type` (kağıt cinsi), `dimensions` (boyut), `page_count`, `published_year`, `edition_number` (baskı sayısı), `first_edition_year` (ilk baskı yılı), `product_code` (benzersiz ürün kodu), `language` |
| PUT / PATCH | `/admin/books/{id}` | Kitap güncelle (dosya yüklemede `POST` + `_method=PUT`) |
| DELETE | `/admin/books/{id}` | Soft delete → 204 |
| POST | `/admin/books/{id}/restore` | Silinen kitabı geri getir |
| POST / PUT / DELETE | `/admin/categories`, `/admin/authors` | CRUD; kitabı olan kayıt silinemez (409) |
| GET / POST / PUT / DELETE | `/admin/users`, `/admin/users/{id}` | Kullanıcı yönetimi (soft delete; kendini silme/rol değiştirme engelli) |
| POST | `/admin/users/{id}/restore` | Silinen kullanıcıyı geri getir |
| GET | `/admin/orders`, `/admin/orders/{id}` | Tüm siparişler (`status`, `search` filtresi) |
| PATCH | `/admin/orders/{id}/status` | Durum güncelle (`pending → shipped → delivered`, iptal); isteğe bağlı `note` (müşteri de görür), çizelgeye kim/ne zaman/not ile kaydedilir |
| GET / POST / PUT / DELETE | `/admin/coupons`, `/admin/coupons/{id}` | Kupon yönetimi (yüzde/sabit tutar, min. sepet, azami indirim, limitler, tarih aralığı); siparişte kullanılmış kupon silinemez (409) |
| GET | `/admin/reviews`, `/admin/reviews/summary`, `/admin/reviews/books` | Müşteri yorumları (`search`, `rating`, `book_id` filtresi), puan özeti/dağılımı ve yorum yapılmış kitaplar |
| DELETE | `/admin/reviews/{id}` | Uygunsuz yorumu sil (işlem kaydına yazılır) |
| GET / PUT | `/admin/settings` | Mağaza ayarları: `low_stock_threshold` (düşük stok eşiği, 0–1000) |
| GET | `/admin/reports/summary` | Toplam gelir, sipariş, satılan kitap, düşük stok, müşteri sayısı |
| GET | `/admin/reports/sales` | Dönemsel gelir: `period=monthly\|yearly`, `count` |
| GET | `/admin/reports/top-books`, `/categories`, `/low-stock` | Çok satanlar, kategori satışları, düşük stok (eşik ayarlardan gelir, yanıtta `meta.threshold`) |
| GET | `/admin/activity-logs` | İşlem kayıtları (`user_id`, `action`, `subject_type`, `from`, `to`) |

**HTTP durum kodları:** `200/201/204` başarı, `401` oturum yok veya hatalı giriş, `403` yetki yok, `404` kayıt yok, `409` iş kuralı ihlali (yetersiz stok, ilişkili kayıt, geçersiz durum geçişi), `422` doğrulama hatası (`errors` alanıyla). Tüm hatalar `{ "message": "..." }` biçimindedir.

**Sipariş kuralları (backend'de):** fiyat ve toplam sunucuda veritabanı fiyatlarından hesaplanır; 500 TL üzeri kargo ücretsizdir, altında 29,90 TL'dir. Stok kontrolü ve düşümü tek transaction içindedir.

**Kupon kuralları (backend'de):** kod büyük/küçük harfe duyarsızdır; aktiflik, başlangıç/bitiş tarihi, minimum sepet tutarı, toplam ve kişi başı kullanım limiti sunucuda kontrol edilir. İndirim ara toplamı aşamaz, yüzde kuponlarında azami indirim uygulanır, kargo ücreti indirimli tutara göre belirlenir. İptal edilen siparişin kupon hakkı geri döner. `first_order_only` işaretli kupon (örn. `HOSGELDIN10`) yalnızca iptal edilmemiş siparişi olmayan müşteriler tarafından kullanılabilir. Kupon satırı sipariş sırasında kilitlenir (eşzamanlı kullanımda limit aşılmaz).

**Sipariş zaman çizelgesi:** her durum değişikliği (`order_status_histories`) kim, ne zaman, hangi durumdan hangisine ve not bilgisiyle kaydedilir. Müşteri yalnızca işlemi yapanın rolünü ("Mağaza"/"Siz") görür; yönetici adı yalnızca panelde görünür.

**Düşük stok uyarısı:** eşik yönetici panelinde (Ayarlar) değiştirilir; dashboard kartı, üst çubuktaki bildirim zili ve raporlar aynı eşiği kullanır. Pasif kitaplar uyarıya dahil edilmez.

> Bu özellikler için yeni tablolar vardır (`coupons`, `order_status_histories`, `settings`; `orders` tablosuna `coupon_id`, `coupon_code`, `discount_amount` eklendi). Mevcut veritabanında `php artisan migrate` çalıştırın; eski siparişlerin çizelgesi otomatik oluşturulur. Örnek kuponlar (`HOSGELDIN10`, `KITAP50`, `YAZ25`, `ESKIKAMPANYA`) `php artisan db:seed` ile yüklenir.

## Frontend Kurulumu (React / Next.js)

Backend'in `http://localhost:8000` adresinde çalıştığından emin olun (`php artisan serve`).

```bash
cd frontend
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000/api
npm run dev                        # http://localhost:3000
```

Uygulama açıldığında vitrin kitapları API'den gelir. Yönetici olarak giriş yapıp (`admin@bookflow.com`) yönetim panelinden kitap, kullanıcı, sipariş, rapor ve işlem kayıtlarına erişebilirsiniz. Sipariş, kullanıcı, rapor ve işlem kayıtları yalnızca uygulamada gerçekten yapılan işlemlerden oluşur; başlangıçta yalnızca 2 hesap ve 15 kitap vardır.
