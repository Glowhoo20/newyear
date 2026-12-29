export interface DilemmaPrompt {
  question: string;
  optionA: string;
  optionB: string;
}

export const DILEMMA_PROMPTS: DilemmaPrompt[] = [
  {
    question: 'Yılbaşı gecesi hayalindeki plan hangisi?',
    optionA: 'Evde pijama, sıcak çay & masa oyunu',
    optionB: 'Şık giyinip dışarıda kalabalık parti',
  },
  {
    question: 'Yılbaşı sofrasının gerçek baş tacı hangisi?',
    optionA: 'Zeytinyağlı sarma & mezeler',
    optionB: 'Fırında hindi / ana yemek şöleni',
  },
  {
    question: 'Gece 01.00’de acıkınca sipariş hakkın bir tane olsa?',
    optionA: 'Tuzlu: pizza / dürüm / tost',
    optionB: 'Tatlı: waffle / baklava / dondurma',
  },
  {
    question: '2027’de sadece tek bir süper gücün olsa?',
    optionA: 'Anında istediğin şehre ışınlanmak',
    optionB: 'Tüm dünya dillerini akıcı konuşmak',
  },
  {
    question: 'İdeal tatil senin için hangisi?',
    optionA: 'Yaz: güneş, deniz ve sahil',
    optionB: 'Kış: kar, şömine ve dağ evi',
  },
  {
    question: 'Bir yıl boyunca sadece bir içecek ücretsiz olsa?',
    optionA: 'Taze kahve çeşitleri',
    optionB: 'Demleme çay / bitki çayları',
  },
  {
    question: 'Yılbaşı çekilişinde hangisini almak daha güzel?',
    optionA: 'Sürprizli, komik bir anı hediyesi',
    optionB: 'Her gün kullanacağın pratik bir eşya',
  },
  {
    question: 'Zaman makinen olsa hangi yöne giderdin?',
    optionA: 'Geçmişe (nostaljik 90’lara dönüş)',
    optionB: 'Geleceğe (2077’yi görmek)',
  },
  {
    question: 'Sabah insanı mısın, gece kuşu mu?',
    optionA: 'Erken kalkan, gün doğumunu seven',
    optionB: 'Gece 02.00’de ilham gelen',
  },
  {
    question: 'Hafta sonu kuralı: sadece biri olabilir!',
    optionA: 'Evde sıfır plan, dizi maratonu',
    optionB: 'Dışarıda kahvaltı, keşif ve yürüyüş',
  },
  {
    question: 'Bir yılbaşı gecesinde hangisi asla eksik olmamalı?',
    optionA: 'Tombala & mini oyunlar',
    optionB: 'Yüksek sesli müzik & dans',
  },
  {
    question: 'Film izlerken en sevdiğin tür hangisi?',
    optionA: 'Kahkaha attıran komedi',
    optionB: 'Ters köşeli gerilim & gizem',
  },
  {
    question: 'Bir yıl boyunca sadece tek bir platform kullansan?',
    optionA: 'Sınırsız müzik / podcast',
    optionB: 'Sınırsız film / dizi',
  },
  {
    question: 'Yılbaşı gecesi 10 milyon TL kazansan ilk ne yapardın?',
    optionA: 'Sessizce yatırım yapıp kimseye söylemem',
    optionB: 'Hemen herkesle büyük bir kutlama & tatil',
  },
  {
    question: 'Uzun yolculukta hangisini tercih edersin?',
    optionA: 'Cam kenarı & kulaklık',
    optionB: 'Direksiyon başında DJ’lik',
  },
  {
    question: 'Kış akşamı hangisi daha huzurlu?',
    optionA: 'Lapa lapa kar yağarken pencereden izlemek',
    optionB: 'Yağmur sesi eşliğinde battaniye altında uyumak',
  },
  {
    question: 'Mesajlaşma tarzın hangisi?',
    optionA: 'Kısa ve net yazılı mesaj',
    optionB: 'Uzun sesli mesaj & emoji yağmuru',
  },
  {
    question: 'Kahvaltı masasında vazgeçemediğin ikili?',
    optionA: 'Simit, peynir ve çay',
    optionB: 'Menemen ve sıcak ekmek',
  },
  {
    question: 'Hayatında bir yıl boyunca sadece hangisi olsun?',
    optionA: 'Sürekli güneşli 25°C hava',
    optionB: 'Gerçek 4 mevsim (kar dahil)',
  },
  {
    question: 'Eski bir arkadaşınla buluşunca ilk tercih?',
    optionA: 'Sakin bir kafede uzun sohbet',
    optionB: 'Birlikte aktivite (bowling, oyun, konser)',
  },
  {
    question: 'Telefonun şarjı mı yoksa interneti mi bitmesin?',
    optionA: 'Asla bitmeyen şarj',
    optionB: 'Her yerde çeken sınırsız internet',
  },
  {
    question: 'Evcil hayvan sahiplenecek olsan?',
    optionA: 'Kedi (bağımsız & mırıldanan)',
    optionB: 'Köpek (neşeli & yürüyüş arkadaşı)',
  },
  {
    question: 'Müzik festivalinde nerede durursun?',
    optionA: 'En ön sırada, hoparlör yanında',
    optionB: 'Arkada ferah yerde, keyfini çıkararak',
  },
  {
    question: 'Spor yapma konusunda daha çok hangisisin?',
    optionA: 'Açık hava yürüyüşü / bisiklet',
    optionB: 'Salon / grup dersi / takım sporu',
  },
  {
    question: 'Alışverişte ödeme tarzın hangisi?',
    optionA: 'İndirim kovalayıp beklemek',
    optionB: 'Beğendiğim an hemen alıp geçmek',
  },
  {
    question: 'Bir günlüğüne görünmez olsan ne yapardın?',
    optionA: 'Dünyadaki gizli yerleri / müzeleri gezerim',
    optionB: 'Arkadaşlarıma zararsız minik şakalar yaparım',
  },
  {
    question: 'Bir kitabın/filmin önce hangisine bakarsın?',
    optionA: 'Konusu ve fragmanı yeter',
    optionB: 'Mutlaka puanına ve yorumlara bakarım',
  },
  {
    question: 'Büyük bir grup fotoğrafında sen genelde?',
    optionA: 'Ön sırada komik poz veren',
    optionB: 'Arka sırada gülümseyip idare eden',
  },
  {
    question: 'Tatlı krizinde kazanan?',
    optionA: 'Çikolatalı sütlü tatlı',
    optionB: 'Şerbetli geleneksel tatlı',
  },
  {
    question: 'Yeni yıla nasıl girmek istersin?',
    optionA: 'Geri sayımı herkesle bağırarak',
    optionB: 'Sakin bir dilek tutup gülümseyerek',
  },
  {
    question: 'Ertesi gün erken kalkacaksan?',
    optionA: 'Disiplinli olup erken yatarım',
    optionB: '“Yarın bakarız” deyip geç yatarım',
  },
  {
    question: 'Partide atıştırmalık kâsesinde ilk biten?',
    optionA: 'Cips ve sos çeşitleri',
    optionB: 'Karışık kuruyemiş & çekirdek',
  },
];
