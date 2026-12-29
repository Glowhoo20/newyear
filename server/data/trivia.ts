export interface TriviaQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  category: string;
}

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  // Yılbaşı & Gelenekler
  {
    question: 'Türkiye’de yılbaşı gecesinin vazgeçilmez kutlama klasiği olan Tombala oyunu köken olarak hangi ülkeden gelmiştir?',
    options: ['İtalya', 'Fransa', 'Yunanistan', 'İspanya'],
    correctIndex: 0,
    category: 'Yılbaşı',
  },
  {
    question: 'Dünyada yeni yıla saat dilimi nedeniyle en erken giren büyük yerleşimlerden biri hangi ülkededir?',
    options: ['Japonya', 'Kiribati', 'Avustralya', 'Yeni Zelanda'],
    correctIndex: 1,
    category: 'Yılbaşı',
  },
  {
    question: 'İspanya’da yılbaşı gecesi saatler 00.00’ı gösterirken her çan vuruşunda hangi gelenek yapılır?',
    options: ['12 zeytin yemek', '12 üzüm yemek', '12 dilek yakmak', '12 madeni para atmak'],
    correctIndex: 1,
    category: 'Yılbaşı',
  },
  {
    question: 'New York Times Square’deki ünlü Yılbaşı Küresi (Ball Drop) ilk kez hangi yıl indirilmiştir?',
    options: ['1899', '1907', '1925', '1950'],
    correctIndex: 1,
    category: 'Yılbaşı',
  },
  {
    question: 'Türk geleneklerinde yılbaşı akşamı bereket getirmesi için kapı eşiğinde kırılan meyve hangisidir?',
    options: ['Elma', 'Ayva', 'Nar', 'Portakal'],
    correctIndex: 2,
    category: 'Yılbaşı',
  },
  {
    question: 'Hangi klasik yılbaşı şarkısı aslında Şükran Günü için yazılmıştır?',
    options: ['Last Christmas', 'Jingle Bells', 'Let It Snow', 'Silent Night'],
    correctIndex: 1,
    category: 'Yılbaşı',
  },
  {
    question: 'Kültürümüzde Noel Baba figürüne ilham veren Aziz Nikolaos’un (Sinterklaas) yaşadığı antik kent hangi ilimizdedir?',
    options: ['İzmir', 'Muğla', 'Antalya', 'Mersin'],
    correctIndex: 2,
    category: 'Yılbaşı',
  },
  {
    question: 'Gregoryen (Miladi) takvimi 1 Ocak’ı yılbaşı olarak yaygınlaştıran ilk Papa kimdir?',
    options: ['Papa XIII. Gregorius', 'Papa II. Julius', 'Papa I. Leo', 'Papa X. Pius'],
    correctIndex: 0,
    category: 'Tarih',
  },
  {
    question: 'Danimarka’da yılbaşı gecesi şans ve dostluk getirmesi için arkadaşların kapısında ne kırılır?',
    options: ['Cam bardak', 'Eski tabak', 'Buz kalıbı', 'Seramik vazo'],
    correctIndex: 1,
    category: 'Yılbaşı',
  },
  // Türkiye
  {
    question: 'Türkiye’nin en uzun kara sınırına sahip olduğu komşu ülke hangisidir?',
    options: ['Irak', 'İran', 'Suriye', 'Gürcistan'],
    correctIndex: 2,
    category: 'Türkiye',
  },
  {
    question: 'Türkiye’de yüz ölçümü bakımından en büyük göl hangisidir?',
    options: ['Tuz Gölü', 'Van Gölü', 'Beyşehir Gölü', 'Eğirdir Gölü'],
    correctIndex: 1,
    category: 'Türkiye',
  },
  {
    question: 'UNESCO Dünya Mirası Listesi’ndeki Göbeklitepe hangi ilimizdedir?',
    options: ['Gaziantep', 'Mardin', 'Adıyaman', 'Şanlıurfa'],
    correctIndex: 3,
    category: 'Türkiye',
  },
  {
    question: 'Türkiye’de güneşin en erken doğduğu il hangisidir?',
    options: ['Van', 'Kars', 'Iğdır', 'Ağrı'],
    correctIndex: 2,
    category: 'Türkiye',
  },
  {
    question: 'İstiklal Marşı’mız TBMM tarafından hangi yıl kabul edilmiştir?',
    options: ['1919', '1920', '1921', '1923'],
    correctIndex: 2,
    category: 'Tarih',
  },
  {
    question: 'Anadolu’daki en yüksek dağ olan Ağrı Dağı’nın yüksekliği yaklaşık kaç metredir?',
    options: ['3.917 m', '4.452 m', '5.137 m', '5.642 m'],
    correctIndex: 2,
    category: 'Türkiye',
  },
  {
    question: 'Türkiye’de “Çay’ın Başkenti” olarak anılan ilimiz hangisidir?',
    options: ['Trabzon', 'Rize', 'Artvin', 'Ordu'],
    correctIndex: 1,
    category: 'Türkiye',
  },
  {
    question: 'Cumhuriyet’in ilanından sonra Türkiye’nin ilk başbakanı kim olmuştur?',
    options: ['Fethi Okyar', 'İsmet İnönü', 'Refik Saydam', 'Celal Bayar'],
    correctIndex: 1,
    category: 'Tarih',
  },
  // Pop Kültür, Sinema & Müzik
  {
    question: 'Yeşilçam efsanesi “Hababam Sınıfı” serisinde İnek Şaban karakterini canlandıran usta oyuncu kimdir?',
    options: ['Şener Şen', 'Kemal Sunal', 'Halit Akçatepe', 'Tarık Akan'],
    correctIndex: 1,
    category: 'Sinema',
  },
  {
    question: '“Evde Tek Başına” (Home Alone) filminde Kevin’ın ailesi yılbaşı tatili için hangi şehre gidiyordu?',
    options: ['Londra', 'Roma', 'Paris', 'Madrid'],
    correctIndex: 2,
    category: 'Sinema',
  },
  {
    question: 'Eurovision Şarkı Yarışması’nda Türkiye’ye 2003 yılında birincilik getiren sanatçı kimdir?',
    options: ['Tarkan', 'Hadise', 'Sertab Erener', 'maNga'],
    correctIndex: 2,
    category: 'Müzik',
  },
  {
    question: '“Kış Uykusu” filmiyle 2014 Cannes Film Festivali’nde Altın Palmiye kazanan yönetmenimiz kimdir?',
    options: ['Fatih Akın', 'Zeki Demirkubuz', 'Nuri Bilge Ceylan', 'Ferzan Özpetek'],
    correctIndex: 2,
    category: 'Sinema',
  },
  {
    question: 'Standart bir piyanoda toplam kaç tuş bulunur?',
    options: ['76', '82', '88', '96'],
    correctIndex: 2,
    category: 'Müzik',
  },
  {
    question: '“Şımarık” şarkısı 1990’larda tüm dünyada hit olan Türk pop yıldızı kimdir?',
    options: ['Kenan Doğulu', 'Mustafa Sandal', 'Tarkan', 'Serdar Ortaç'],
    correctIndex: 2,
    category: 'Müzik',
  },
  {
    question: 'Oscar tarihinde en iyi film ödülünü kazanan İngilizce dışındaki ilk film hangisidir?',
    options: ['Roma', 'Parazit', 'Amélie', 'Hayat Güzeldir'],
    correctIndex: 1,
    category: 'Sinema',
  },
  {
    question: 'Netflix’te yayınlanan ve rekor izlenmeye ulaşan “Squid Game” dizisi hangi ülkenin yapımıdır?',
    options: ['Japonya', 'Çin', 'Tayland', 'Güney Kore'],
    correctIndex: 3,
    category: 'Pop Kültür',
  },
  // Genel Kültür & Bilim
  {
    question: 'Güneş Sistemi’nde yüzey sıcaklığı en yüksek olan gezegen hangisidir?',
    options: ['Merkür', 'Venüs', 'Mars', 'Jüpiter'],
    correctIndex: 1,
    category: 'Bilim',
  },
  {
    question: 'Bir yılın 366 gün sürdüğü “artık yıl”da hangi aya 1 gün eklenir?',
    options: ['Ocak', 'Şubat', 'Temmuz', 'Aralık'],
    correctIndex: 1,
    category: 'Genel Kültür',
  },
  {
    question: 'Periyodik tabloda sembolü “Au” olan değerli element hangisidir?',
    options: ['Gümüş', 'Bakır', 'Altın', 'Alüminyum'],
    correctIndex: 2,
    category: 'Bilim',
  },
  {
    question: 'İnsan vücudundaki en büyük organ hangisidir?',
    options: ['Karaciğer', 'Deri', 'Akciğer', 'Beyin'],
    correctIndex: 1,
    category: 'Bilim',
  },
  {
    question: 'Satranç tahtasında toplam kaç kare bulunur?',
    options: ['48', '56', '64', '72'],
    correctIndex: 2,
    category: 'Genel Kültür',
  },
  {
    question: 'Olimpiyat halkaları kaç farklı renkten oluşur?',
    options: ['4', '5', '6', '7'],
    correctIndex: 1,
    category: 'Spor',
  },
  {
    question: 'Dünya’nın kendi ekseni etrafında bir tam tur dönmesi yaklaşık ne kadar sürer?',
    options: ['12 saat', '24 saat', '7 gün', '365 gün'],
    correctIndex: 1,
    category: 'Bilim',
  },
  {
    question: 'FIFA Dünya Kupası’nı tarihte en çok kazanan ülke hangisidir?',
    options: ['Almanya', 'İtalya', 'Arjantin', 'Brezilya'],
    correctIndex: 3,
    category: 'Spor',
  },
  {
    question: 'Kahve çekirdeği aslında hangi meyve grubundan bir bitkinin tohumudur?',
    options: ['Kiraz benzeri meyve', 'Ceviz kabuğu', 'Baklagil', 'Kök yumru'],
    correctIndex: 0,
    category: 'Genel Kültür',
  },
  {
    question: 'Ahtapotların kaç tane kalbi vardır?',
    options: ['1', '2', '3', '4'],
    correctIndex: 2,
    category: 'Bilim',
  },
  {
    question: 'Dünyaca ünlü “Mona Lisa” tablosu hangi müzede sergilenmektedir?',
    options: ['British Museum', 'Uffizi', 'Prado', 'Louvre'],
    correctIndex: 3,
    category: 'Genel Kültür',
  },
];
