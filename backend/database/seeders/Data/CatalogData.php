<?php

namespace Database\Seeders\Data;

/** İlk kurulumda vitrin boş kalmasın diye yüklenen başlangıç kitap kataloğu. */
class CatalogData
{
    public const CATEGORIES = [
        'Dünya Klasikleri',
        'Yazılım',
        'Kişisel Gelişim',
        'Bilim Kurgu',
        'Tarih',
        'Psikoloji',
        'Felsefe',
        'Biyografi',
        'Bilim',
    ];

    public const AUTHORS = [
        'George Orwell',
        'Robert C. Martin',
        'James Clear',
        'Ray Bradbury',
        'J.K. Rowling',
        'Yuval Noah Harari',
        'Paulo Coelho',
        'İlber Ortaylı',
        'Viktor E. Frankl',
        'Friedrich Nietzsche',
        'Walter Isaacson',
        'Stefan Zweig',
        'Sabahattin Ali',
        'Fyodor Dostoyevski',
        'Carl Sagan',
    ];

    /** [başlık, fiyat, stok, kapak dosyası (database/seeders/covers), isbn, yazar indeksi, kategori indeksi] */
    public const BOOKS = [
        ['1984', 45.90, 120, '9780451524935.png', '9780451524935', 0, 3],
        ['Clean Code', 210.00, 45, '9780132350884.png', '9780132350884', 1, 1],
        ['Atomik Alışkanlıklar', 120.00, 200, '9786052163115.png', '9786052163115', 2, 2],
        ['Fahrenheit 451', 65.00, 85, '9781451673319.png', '9781451673319', 3, 3],
        ['Sapiens', 95.00, 150, '9786052205532.png', '9786052205532', 5, 4],
        ['Harry Potter', 88.00, 60, '9780747532743.png', '9780747532743', 4, 3],
        ['Simyacı', 42.00, 300, '9789750726439.png', '9789750726439', 6, 0],
        ['Bir Ömür Nasıl Yaşanır?', 55.00, 180, '9786057635836.png', '9786057635836', 7, 4],
        ['İnsanın Anlam Arayışı', 48.00, 250, '9789755395269.png', '9789755395269', 8, 5],
        ['Böyle Söyledi Zerdüşt', 60.00, 110, '9786053606116.png', '9786053606116', 9, 6],
        ['Steve Jobs', 135.00, 90, '9786050904444.png', '9786050904444', 10, 7],
        ['Satranç', 25.00, 400, '9786053606115.png', '9786053606115', 11, 0],
        ['Kürk Mantolu Madonna', 35.00, 500, '9789753638029.png', '9789753638029', 12, 0],
        ['Suç ve Ceza', 75.00, 140, '9789750719387.png', '9789750719387', 13, 0],
        ['Kozmos', 115.00, 75, '9789752115118.png', '9789752115118', 14, 8],
    ];

    /**
     * Örnek künye bilgileri (isbn => [yayınevi, çevirmen, orijinal adı, cilt tipi, kağıt cinsi,
     * boyut, sayfa, yayın yılı, baskı sayısı, ilk baskı yılı]). Gösterim amaçlı örnek veridir;
     * yönetim panelinden değiştirilebilir.
     */
    public const DETAILS = [
        '9780451524935' => ['Can Yayınları', 'Celal Üster', 'Nineteen Eighty-Four', 'Karton Kapak', 'Kitap Kağıdı', '13,5 x 21', 352, 2019, 40, 1949],
        '9780132350884' => ['Pearson Education', null, 'Clean Code', 'Karton Kapak', '2. Hamur', '17,5 x 23,5', 464, 2008, 1, 2008],
        '9786052163115' => ['Pegasus Yayınları', 'Kerem Tuncer', 'Atomic Habits', 'Karton Kapak', 'Kitap Kağıdı', '13,5 x 21,5', 328, 2019, 5, 2018],
        '9781451673319' => ['İthaki Yayınları', 'Ahmet Ergenç', 'Fahrenheit 451', 'Karton Kapak', '1. Hamur', '13,5 x 21', 208, 2020, 12, 1953],
        '9786052205532' => ['Kolektif Kitap', 'Ertuğrul Genç', 'Sapiens: A Brief History of Humankind', 'Karton Kapak', 'Kitap Kağıdı', '15 x 22', 464, 2015, 80, 2011],
        '9780747532743' => ['Yapı Kredi Yayınları', 'Sevin Okyay', "Harry Potter and the Philosopher's Stone", 'Karton Kapak', '2. Hamur', '13,5 x 21,5', 336, 2001, 30, 1997],
        '9789750726439' => ['Can Yayınları', 'Ahmet Cemal', 'O Alquimista', 'Karton Kapak', '2. Hamur', '13,5 x 21', 192, 2018, 55, 1988],
        '9786057635836' => ['Kronik Kitap', null, null, 'Karton Kapak', 'Kitap Kağıdı', '13,5 x 21,5', 208, 2021, 3, 2021],
        '9789755395269' => ['Okuyan Us Yayınları', 'Selçuk Budak', "Man's Search for Meaning", 'Karton Kapak', '2. Hamur', '13,5 x 21', 176, 2013, 20, 1946],
        '9786053606116' => ['İş Bankası Kültür Yayınları', 'Mustafa Tüzel', 'Also sprach Zarathustra', 'Karton Kapak', '2. Hamur', '13,5 x 21', 440, 2018, 10, 1883],
        '9786050904444' => ['Domingo Yayınevi', 'Ayşe Işın Sarıgöl', 'Steve Jobs', 'Ciltli', 'Kitap Kağıdı', '16 x 24', 696, 2011, 2, 2011],
        '9786053606115' => ['İş Bankası Kültür Yayınları', 'Ahmet Cemal', 'Schachnovelle', 'Karton Kapak', '1. Hamur', '12 x 19,5', 80, 2019, 25, 1942],
        '9789753638029' => ['YKY', null, null, 'Karton Kapak', '2. Hamur', '13,5 x 21', 160, 2017, 90, 1943],
        '9789750719387' => ['İş Bankası Kültür Yayınları', 'Mehmet Özgül', 'Преступление и наказание', 'Karton Kapak', '2. Hamur', '13,5 x 21', 688, 2019, 15, 1866],
        '9789752115118' => ['Say Yayınları', 'Ayşe Başçı Sander', 'Cosmos', 'Karton Kapak', 'Kitap Kağıdı', '15 x 22', 400, 2016, 12, 1980],
    ];
}
