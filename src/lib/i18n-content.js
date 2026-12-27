import { KONCOLOS } from './koncolos';
import { METROPOL } from './metropol';
/* ------------------------------------------------------------------
   i18n içerik verisi — TR / EN.

   `LanguageProvider.jsx`'ten ayrı: o dosya sadece component/hook export ediyor
   (react-refresh/fast-refresh bunu ister), içerik burada.
------------------------------------------------------------------- */

export const CONTENT = {
  tr: {
    koncolos: KONCOLOS.tr,
    metropol: METROPOL.tr,
    nav: {
      skip: 'İçeriğe atla', menu: 'Ana menü', toggle: 'Menüyü aç veya kapat',
      home: 'Ana sayfa', games: 'Projeler', engine: 'Deneyim alanı', about: 'Stüdyo', contact: 'İletişim',
      founder: 'Kurucu', prev: 'Önceki', next: 'Sonraki',
    },
    hero: {
      desc: 'İstanbul merkezli bağımsız bir stüdyoyuz. Mobil, web ve masaüstü için oyunlar ve uygulamalar geliştiriyoruz.',
      primary: 'Projeleri keşfet',
      pause: 'Dönen yazıyı durdur', resume: 'Dönen yazıyı oynat',
      featured: 'Öne çıkanlar',
      art: 'Tanıtım çizimi',
      stats: [
        { value: '9', label: 'Yayında' },
        { value: '5★', label: 'App Store Puanı' },
        { value: '4,6★', label: 'Google Play Puanı' },
      ],
    },

    viewport: {
      title: 'Deneyim alanı', lead: 'Metroray’da ilk yükünü taşı veya Ardio’nun ses kontrollerini dene.',
      tabs: { game: 'OYUN', app: 'UYGULAMA' },
      hint: 'Sekmeyi değiştir',
      // Metroray Mini (MetrorayMini.jsx). Canvas'a çizilen etiketler
      // (cargo/coupler) kaynakta büyük harf — canvas CSS uppercase bilmez.
      game: {
        caption: 'METRORAY · GELİŞTİRİLİYOR',
        note: 'Yük treni oyunumuzun çekirdek mekaniği — sandıkları dökmeden istasyona ulaş.',
        cta: 'Sürmek için basılı tut',
        hint: 'Basılı tut: gaz · Bırak: yavaşla',
        cargo: 'YÜK',
        coupler: 'KANCA',
        perfect: 'Kusursuz teslimat',
        arrived: 'İstasyona vardın',
        crates: 'sandık',
        seconds: 'sn',
        best: 'en iyi',
        again: 'Tekrar sürmek için bas',
        decimal: ',',
        aria: 'Metroray mini oyunu. Basılı tutarak treni sür, bırakınca yavaşlar. Tepelere hızlı girersen sandıklar düşer.',
      },
      // Ardio Mini (ArdioMini.jsx)
      app: {
        caption: 'ARDIO · YAYINDA',
        note: 'Şifreli bağlantılı sesli sohbet — bas, konuş, sesleri ayarla.',
        room: 'lobi',
        e2e: 'Şifreli bağlantı',
        latency: 'Gecikme',
        you: 'Sen',
        ptt: 'Konuşmak için basılı tut',
        talking: 'Konuşuyorsun',
        noise: 'Gürültü engelleme',
        volume: 'ses',
        open: "Ardio'yu aç",
        openAria: "Ardio'yu yeni sekmede aç (ardio.space)",
      },
    },

    about: {
      eyebrow: 'KİM OLDUĞUMUZ',
      title: 'Hakkımızda',
      quotePre: '“En sevdiğimiz an, ',
      quoteHighlight: 'arkadaşına dönüp',
      quotePost: ' ‘Sen de gördün mü?’ dediğin an.”',
      p1: 'Ardeko Studios, 2023’te İstanbul’da kurulan bağımsız bir oyun ve yazılım stüdyosu. İlk oyunlarımızdan Legend of Rey’i itch.io’da yayımladık. Switch Master ile mobil mağazalara adım attık.',
      p2: 'Bugün Decoy’da arkadaşlarınla blöf yapabilir, Ardio’da aynı odaya bağlanabilirsin. Yeni oyunumuz METROPOL: OMEGA, on iki gündür karanlıkta kalan bir İstanbul’da geçiyor. Koncolos’ta ise seni Karadeniz’in sisli ormanlarına götürüyoruz.',
      values: [
        { key: 'speed', icon: '⚡', title: 'Hız & Yalınlık', desc: 'Her mekanik sezgisel, her piksel kasıtlı. Gürültüyü çıkar, özü bırak.' },
        { key: 'player', icon: '🎮', title: 'Oyuncu Odaklı', desc: 'Her kararı gerçek oyuncularla test ederiz. Eğlence asla pazarlamaya kurban edilmez.' },
        { key: 'rnd', icon: '🔬', title: 'AR-GE Kültürü', desc: 'Kanıtlanmış kalıpları kırarız. Her proje bir deney, her hata bir ders.' },
        { key: 'global', icon: '🌍', title: 'Küresel Vizyon', desc: 'İstanbul\'dan dünyanın her köşesine ulaşan oyunlar kodluyoruz.' },
      ],
      place: 'İstanbul, Türkiye',
      since: '2023\'ten beri',
      localTime: 'Yerel saat',
      cityAlt: 'Gece İstanbul siluetinin piksel sanat çizimi: Galata Kulesi, Sultanahmet Camii, Ayasofya ve Boğaz Köprüsü, önde vapurlar.',
      journey: 'Yolculuğumuz',
      journeyLead: 'İlk denemelerimizden bugünkü projelerimize kadar stüdyonun hikâyesi.',
      journeyMore: 'Daha eski projeler',
      journeyStatProjects: 'kilometre taşı',
      journeyStatYears: 'yıl',
      journeyStatShipped: 'yayında',
      journeyExpand: 'Detay',
      months: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
      journeyFilters: {
        all: 'TÜMÜ',
        studio: 'STÜDYO',
        game: 'OYUN',
        app: 'UYGULAMA',
        corporate: 'KURUMSAL',
        rnd: 'AR-GE',
      },
      journeyBadges: {
        studio: 'STÜDYO',
        game: 'OYUN',
        app: 'UYGULAMA',
        web: 'WEB',
        corporate: 'KURUMSAL',
        rnd: 'AR-GE',
      },
      journeyLinks: {
        github: 'Kaynak kodu', promo: 'Tanıtım',
        live: 'Canlı',
        appStore: 'App Store',
        googlePlay: 'Google Play',
        itch: 'itch.io',
        restricted: 'Telif nedeniyle paylaşılmıyor',
        inProgress: 'Geliştiriliyor',
      },
      journeyItems: {
        studioFounded: {
          title: 'Ardeko Studios kuruldu',
          desc: 'Bağımsız bir oyun ve etkileşimli medya stüdyosu olarak yola çıkıldı — 1 geliştirici, 0 ödün.',
        },
        protocol: {
          title: 'Protocol',
          desc: 'Heyecan dolu bir hız ve strateji yarışı. Stüdyonun ilk oyun denemelerinden biri.',
        },
        ardobot: {
          title: 'Ardobot',
          desc: 'Yapay zeka destekli, özelleştirilebilir bir Discord botu.',
        },
        teknofest: {
          title: 'Teknofest Otonom Su Altı Dronu',
          desc: 'Otonom görüntü işleme teknolojisiyle tasarlanan su altı dronu. Yazılım tarafı gerçek zamanlı görüntü analizi üzerine kuruldu.',
        },
        wordeko: {
          title: 'Wordeko',
          desc: 'Eğlenceli bir kelime tahmin oyunu.',
        },
        legendOfRey: {
          title: 'Legend of Rey',
          desc: 'Python tabanlı macera platform oyunu. itch.io\'da yayınlanan ilk oyunumuz.',
        },
        renault: {
          title: 'Renault Randevu & Muayene',
          desc: 'Renault MAIS için geliştirilen randevu ve muayene uygulaması.',
        },
        ardaguner: {
          title: 'ardaguner.com',
          desc: 'Kurucunun kişisel portfolyo sitesi yayına alındı — projeler, yetenekler ve iletişim tek adreste.',
        },
        stok: {
          title: 'Stok Ekstresi Web Uygulaması',
          desc: 'MSSQL veritabanı ile çalışan, filtrelenebilir ASP.NET Core MVC tabanlı stok takibi uygulaması.',
        },
        ardio: {
          title: 'Ardio',
          desc: 'Tarayıcıda ve Windows’ta çalışan sesli sohbet uygulaması: Opus ses, gürültü engelleme, kamera ve ekran paylaşımı. Hesap gerekmez; ses ve görüntü şifreli bağlantıyla, mümkün olduğunda doğrudan katılımcılar arasında iletilir.',
        },
        nebula: {
          title: 'Nebula — Balon Patlatma',
          desc: '50 seviyelik ve sonsuz modlu, kozmik temalı bir bubble shooter. React, Phaser 3, FastAPI ve MongoDB ile geliştirildi.',
        },
        switchMaster: {
          title: 'Switch Master: Railway',
          desc: 'İlk oyun App Store ve Google Play\'de yayına girdi. Demiryolu makaslarını doğru zamanda çevirmeye dayanan minimalist bulmaca.',
        },
        ardekostudios: {
          title: 'ardekostudios.com',
          desc: 'Stüdyonun kendi sitesi yayına alındı — React 19, Vite 8 ve Tailwind v4 üzerine kurulu, TR/EN iki dilli.',
        },
        sarteks: {
          title: 'Sarteks Makina',
          desc: 'Adana merkezli, 50 yılı aşkın süredir Türk iplik sektörüne tekstil makinesi, sarfiyat ve satış sonrası servis sağlayan Sarteks Makina\'nın kurumsal sitesi. Next.js 16 üzerine kurulu; RTL desteğiyle birlikte 10 dilde yayında.',
        },
        dny: {
          title: 'DNY Bilişim',
          desc: 'DNY Bilişim için kurumsal web sitesi: hizmetler, referanslar, SSS ve uzaktan destek sayfaları.',
        },
        decoy: {
          title: 'Decoy',
          desc: 'Yedi ulusun hileli savaşı. Gerçek zamanlı alan hakimiyeti stratejisi: bir bölgenin yayınladığı güç ile gerçek gücü aynı şey değildir.',
        },
        torpidodan: {
          title: 'Torpidodan',
          desc: 'İkinci el araba alım-satım simülasyonu. Aracın gerçek değerini asla göremezsin — ekspertize öde, gürültüyü azalt.',
        },
        kafa: { title: 'Kafa Kafaya', desc: 'İki oyunculu, fizik tabanlı kafa topu oyunu.' },
        rushville: { title: 'Rushville', desc: 'Mahalleleri yollarla birbirine bağlayıp şehrin trafiğini yönettiğin mobil bulmaca.' },
        skyline: { title: 'Skyline Swinger', desc: 'Şehirde binaların arasından sarkaç hareketiyle ilerlediğin sonsuz koşu oyunu.' },
        forza: { title: 'Forza Orbit', desc: 'Halkaların dönüşünü takip et ve doğru anda diğer halkaya sıçra.' },
        apex: { title: 'Apex Shift', desc: 'Pist editörü, çevrimiçi yarışlar ve takım yönetimiyle tarayıcıda oynanan yarış oyunu.' },
        erafront: { title: 'Erafront', desc: 'Beş çağ boyunca üssünü savunduğun Windows strateji oyunu.' },
        metroray: { title: 'Metroray', desc: 'Vagonları bağla ve engebeli arazide yükünü kaybetmeden istasyona ulaş.' },
        mobileKit: { title: 'Ardeko Mobile Kit', desc: 'Mobil oyunlarımızın iOS ve Android sürümlerini hazırlamak için ortak derleme araçları.' },
        boya: { title: 'Boya Ligi', desc: 'Canlı yayın izleyicilerinin renk takımlarına katıldığı bir arena prototipi.' },
        beglobal: { title: 'Be Global Packaging', desc: 'Ambalaj seçeneklerini malzeme ve biçime göre sunan yedi dilli ürün kataloğu.' },
        baranmakine: { title: 'Baran Makine', desc: 'Baran Makine’nin Türkçe ve İngilizce sitesinde ziyaretçiler kuyumcu makinelerini ve el aletlerini inceleyip teklif isteyebiliyor.' },
        koncolos: { title: 'Koncolos', desc: 'Türk mitolojisinden beslenen psikolojik korku oyunumuzda 2–6 arkadaş Ayazlı Vadisi’ni birlikte geçiyor.' },
        metropol: { title: 'METROPOL: OMEGA', desc: 'Karanlıkta kalan İstanbul’da geçen co‑op korku oyunumuzda 4–6 kişi, her katı aynı kapıya çıkan bir apartmandan inmeye çalışıyor.' },
      },
    },

    games: {
      eyebrow: 'Oyunlar ve uygulamalar',
      filter: 'Platforma göre filtrele', superShot: 'SÜPER ŞUT HAZIR!',
      platforms: { all: 'Tümü', mobile: 'Mobil', web: 'Web', desktop: 'Masaüstü' },
      title: 'PROJELERİMİZ',
      statusLive: '● Yayında',
      statusSoon: 'Çok Yakında',
      hintBrowser: 'Tarayıcıda aç ya da masaüstüne kur',
      hintOneClick: 'Kurulum gerekmez',
      comingToStores: 'Mağazalarda çok yakında',
      reviewsSuffix: 'değerlendirme',
      secret: {
        codename: 'WINDOWS · STRATEJİ',
        title: 'ERAFRONT',
        desc: 'Taş Devri’nden geleceğe uzanan beş çağ boyunca üssünü savun. Yeni birimlerle ordunu güçlendir ve bir sonraki çağa ne zaman geçeceğine karar ver.',
        soon: 'Geliştiriliyor',
        folderLabel: 'Gizli proje dosyası — aç/kapat',
      },
      items: {
        switch: {
          desc: 'Demiryolu makaslarını doğru zamanda değiştir, trenleri kazasız hedeflerine ulaştır. Refleks ve stratejiyi birleştiren minimalist bir bulmaca deneyimi.',
          rating: '5 · 10+',
        },
        ardio: {
          subtitle: 'Arkadaşlarınla aynı frekansta buluş',
          desc: 'Hesap açmadan bir oda kur. Bağlantıyı paylaş, sesli konuş veya ekranını göster. Ses ve görüntü şifreli bağlantıyla, mümkün olduğunda doğrudan katılımcılar arasında iletilir. Mesajlar saklanmaz.',
          linkPrimary: 'SOHBETE BAŞLA',
          linkSecondary: 'WINDOWS için indir',
          linkSecondaryNote: 'WINDOWS 10/11 · 64-BIT · Kurulum dosyası',
        },
        forza: {
          desc: 'Halkadan halkaya fırla, tam kenarda \'Perfect\' yakala. Zamanlama üzerine kurulu minimalist, hipnotik bir arcade.',
          linkPrimary: 'OYNA',
        },
        apex: {
          desc: 'Kendi pistini çiz, en iyi turunu geçmeye çalış veya oda koduyla arkadaşlarını yarışa çağır. Menajer modunda takımın kararlarını sen ver.',
          linkPrimary: 'OYNA',
        },
        lore: {
          title: 'Legend of Rey',
          subtitle: 'Her yankı, unutulmuş bir gerçeği fısıldar.',
          desc: 'Yıkık sütunların arasında hâlâ yankılanan bir geçmişin izini sür. Elde işlenmiş piksel bir dünyada keşif, dövüş ve hikâyeyi birleştiren karanlık fantezi macerası.',
        },
        kafa: {
          // Ortak rozet "Çok Yakında"; bu projenin tarihi belirsiz, o yüzden
          // bir tık geri çekildi. EN tarafında karşılığı zaten "Coming Soon",
          // yani orada "çok" vurgusu hiç yoktu — override gerekmiyor.
          statusLabel: 'Geliştiriliyor',
          soonNote: 'iOS ve Android',
          desc: 'İki oyuncunun kıyasıya çarpıştığı, fizik tabanlı hızlı bir kafa topu oyunu. Kupalar, yetenek kartları ve çevrimiçi sıralamayla rekabetçi mobil deneyim.',
        },
        rushville: {
          desc: 'Büyüyen şehrin trafiğini akışta tut. Renk renk mahalleleri yollarla bağla, tıkanıklığı çöz — sade ama derin bir şehir-bulmaca.',
        },
        skyline: {
          desc: 'Alacakaranlık şehrinde ağdan ağa savrul. Sarkaç fiziğiyle çalışan, refleks odaklı sonsuz koşu.',
        },
        decoy: {
          subtitle: 'Gücünü gizle, düşmanını yanılt',
          desc: 'Çevrimiçi bir strateji oyununda yedi ulus aynı haritayı paylaşıyor. Rakibin görünen gücüne ne kadar güvenirsin? Blöfü çöz, kuşatmayı tamamla.',
          linkPrimary: 'OYNA',
        },
        torpidodan: {
          subtitle: 'Gerçek değeri asla göremezsin',
          desc: 'İkinci el araba alım-satım simülasyonu. Bir aracın gerçek değeri sana kapalı; elinde sadece gürültülü bir tahmin var. Ekspertize öde, gürültüyü azalt — ya da riske gir ve pazarlık masasında öde.',
        },
      },
      scenes: {
        decoy: { broadcast: 'YAYINLANAN', real: 'GERÇEK' },
        // Sahnedeki sayılar oyunun kendi simülasyonundan (bkz. Games.jsx →
        // TD_CARS); buradakiler oyundaki metinlerin kalıpları. {p} yüzde,
        // {dir} yön, {tl} tutar — doldurma `tdCaptions`'ta.
        torpidodan: {
          levels: ['GÖZ KARARI', 'TEMEL EKSPERTİZ', 'TAM EKSPERTİZ'],
          bands: ['±%51', '±%22', '±%7'],
          ask: 'MASADAKİ FİYAT',
          pct: '%{n}',
          same: 'Masadaki fiyat tahminle aynı',
          inside: 'Masadaki fiyat tahminden {p} {dir} · bant içinde',
          up: 'yukarı',
          down: 'aşağı',
          above: 'Masadaki fiyat tahminden {p} yukarı — pahalı duruyor',
          flags: {
            tramerHidden: 'Gizlenmiş tramer kaydı: {tl}',
            kmRollback: 'Kilometre düşürülmüş',
            swappedEngine: 'Motor değişmiş',
          },
          dealLine: 'El sıkıştınız — {tl}',
        },
      },
    },

    contact: {
      eyebrow: 'Ulaşın',
      title: 'İLETİŞİM',
      lead: 'Bir oyunla ilgili geri bildirimini, basın sorularını veya iş birliği fikrini bize yaz.',
      cards: [
        { kind: 'email', icon: '✉️', label: 'E-posta', value: 'info@ardekostudios.com', href: 'mailto:info@ardekostudios.com' },
        { kind: 'instagram', icon: '📸', label: 'INSTAGRAM', value: '@ardekostudios', href: 'https://www.instagram.com/ardekostudios/' },
        { kind: 'location', icon: '📍', label: 'Konum', value: 'İstanbul, Türkiye' },
      ],
      responseNote: 'Türkçe ve İngilizce yazabilirsiniz',
      form: {
        nameLabel: 'Adınız',
        namePlaceholder: 'Adınız ve soyadınız',
        emailLabel: 'E-posta',
        emailPlaceholder: 'ad@ornek.com',
        messageLabel: 'Mesajınız',
        messagePlaceholder: 'Merhaba, sizinle iletişime geçmek istiyorum...',
        send: 'Gönder →',
        sending: 'Gönderiliyor...',
        serverError: 'Bir hata oluştu. Lütfen tekrar deneyin veya direkt e-posta gönderin.',
        errors: {
          name: 'Ad gerekli',
          email: 'E-posta gerekli',
          emailInvalid: 'Geçerli bir e-posta girin',
          message: 'Mesaj gerekli',
        },
        successTitle: 'Mesajınız ulaştı!',
        successBody: 'En kısa sürede geri dönüş yapacağız.',
        sendAnother: 'Yeni mesaj gönder',
      },
    },

    footer: {
      desc: '2023’ten beri İstanbul’da oyunlar ve yazılım geliştiriyoruz. Mobilde, tarayıcıda ve masaüstünde.',
      social: 'Sosyal',
      legal: 'Hukuki',
      privacy: 'Gizlilik Politikası',
      rights: 'Tüm hakları saklıdır.',
      toTop: 'Başa dön',
    },
  },

  en: {
    koncolos: KONCOLOS.en,
    metropol: METROPOL.en,
    nav: {
      skip: 'Skip to content', menu: 'Main navigation', toggle: 'Toggle navigation',
      home: 'Home', games: 'Projects', engine: 'Playground', about: 'Studio', contact: 'Contact',
      founder: 'Founder', prev: 'Previous', next: 'Next',
    },
    hero: {
      desc: 'We’re an independent studio in Istanbul building games and apps for mobile, web and desktop.',
      primary: 'Explore projects',
      pause: 'Pause rotating text', resume: 'Resume rotating text',
      featured: 'Featured',
      art: 'Promotional art',
      stats: [
        { value: '9', label: 'Live' },
        { value: '5★', label: 'App Store Rating' },
        { value: '4.6★', label: 'Google Play Rating' },
      ],
    },

    viewport: {
      title: 'Playground', lead: 'Haul your first load in Metroray or try the voice controls in Ardio.',
      tabs: { game: 'GAME', app: 'APP' },
      hint: 'Switch tab',
      game: {
        caption: 'METRORAY · IN DEVELOPMENT',
        note: 'The core mechanic of our freight-train game — reach the station without spilling the crates.',
        cta: 'Hold to drive',
        hint: 'Hold: throttle · Release: ease off',
        cargo: 'CARGO',
        coupler: 'COUPLER',
        perfect: 'Perfect delivery',
        arrived: 'You made it to the station',
        crates: 'crates',
        seconds: 's',
        best: 'best',
        again: 'Press to drive again',
        decimal: '.',
        aria: 'Metroray mini game. Hold to drive the train, release to slow down. Take the hills too fast and the crates fall off.',
      },
      app: {
        caption: 'ARDIO · LIVE',
        note: 'Encrypted-link voice chat — push to talk, tune every voice.',
        room: 'lobby',
        e2e: 'Encrypted link',
        latency: 'Latency',
        you: 'You',
        ptt: 'Hold to talk',
        talking: "You're talking",
        noise: 'Noise suppression',
        volume: 'volume',
        open: 'Open Ardio',
        openAria: 'Open Ardio in a new tab (ardio.space)',
      },
    },

    about: {
      eyebrow: 'WHO WE ARE',
      title: 'About Us',
      quotePre: '“Our favourite moment is when you ',
      quoteHighlight: 'turn to a friend',
      quotePost: ' and ask, ‘Did you see that too?’”',
      p1: 'Ardeko Studios is an independent game and software studio founded in Istanbul in 2023. We released one of our first games, Legend of Rey, on itch.io. Switch Master took us to the mobile stores.',
      p2: 'Today you can bluff your friends in Decoy and catch up in an Ardio room. Our next game, METROPOL: OMEGA, is set in an Istanbul that has been dark for twelve days. Koncolos takes you into the misty forests of the Black Sea coast.',
      values: [
        { key: 'speed', icon: '⚡', title: 'Speed & Simplicity', desc: 'Every mechanic intuitive, every pixel deliberate. Cut the noise, keep the core.' },
        { key: 'player', icon: '🎮', title: 'Player First', desc: 'We test every decision with real players. Fun is never sacrificed for marketing.' },
        { key: 'rnd', icon: '🔬', title: 'R&D Culture', desc: 'We break proven patterns. Every project is an experiment, every failure a lesson.' },
        { key: 'global', icon: '🌍', title: 'Global Vision', desc: 'We code games that travel from Istanbul to every corner of the world.' },
      ],
      place: 'Istanbul, Turkey',
      since: 'Since 2023',
      localTime: 'Local time',
      cityAlt: 'Pixel art of the Istanbul skyline at night: Galata Tower, the Blue Mosque, Hagia Sophia and the Bosphorus Bridge, with ferries in front.',
      journey: 'Our Journey',
      journeyLead: 'The story of the studio, from our first experiments to our latest work.',
      journeyMore: 'Earlier projects',
      journeyStatProjects: 'milestones',
      journeyStatYears: 'years',
      journeyStatShipped: 'shipped',
      journeyExpand: 'Details',
      months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      journeyFilters: {
        all: 'ALL',
        studio: 'STUDIO',
        game: 'GAME',
        app: 'APP',
        corporate: 'CLIENT WORK',
        rnd: 'R&D',
      },
      journeyBadges: {
        studio: 'STUDIO',
        game: 'GAME',
        app: 'APP',
        web: 'WEB',
        corporate: 'CLIENT WORK',
        rnd: 'R&D',
      },
      journeyLinks: {
        github: 'Source', promo: 'Overview', 'Görüntü İşleme': 'Computer Vision', Kurumsal: 'Enterprise', Mobil: 'Mobile',
        live: 'Live',
        appStore: 'App Store',
        googlePlay: 'Google Play',
        itch: 'itch.io',
        restricted: 'Not shared due to copyright',
        inProgress: 'In development',
      },
      journeyItems: {
        studioFounded: {
          title: 'Ardeko Studios founded',
          desc: 'Started out as an independent game and interactive media studio — 1 developer, 0 compromises.',
        },
        protocol: {
          title: 'Protocol',
          desc: 'An exciting race of speed and strategy. One of the studio\'s earliest game experiments.',
        },
        ardobot: {
          title: 'Ardobot',
          desc: 'An AI-powered, fully customizable Discord bot.',
        },
        teknofest: {
          title: 'Teknofest Autonomous Underwater Drone',
          desc: 'An underwater drone built around autonomous computer vision. The software side centred on real-time image analysis.',
        },
        wordeko: {
          title: 'Wordeko',
          desc: 'A fun word guessing game.',
        },
        legendOfRey: {
          title: 'Legend of Rey',
          desc: 'A Python-based adventure platformer. Our first game shipped on itch.io.',
        },
        renault: {
          title: 'Renault Appointment & Inspection',
          desc: 'An appointment and vehicle inspection app built for Renault MAIS.',
        },
        ardaguner: {
          title: 'ardaguner.com',
          desc: 'The founder\'s personal portfolio site went live — projects, skills and contact in one place.',
        },
        stok: {
          title: 'Stock Statement Web App',
          desc: 'A filterable stock tracking application on ASP.NET Core MVC, backed by an MSSQL database.',
        },
        ardio: {
          title: 'Ardio',
          desc: 'Voice chat for the browser and Windows: Opus audio, noise suppression, camera and screen sharing. No account needed; audio and video travel over encrypted connections, directly between participants whenever possible.',
        },
        nebula: {
          title: 'Nebula — Bubble Shooter',
          desc: 'A cosmic-themed bubble shooter with 50 levels and an endless mode. Built with React, Phaser 3, FastAPI and MongoDB.',
        },
        switchMaster: {
          title: 'Switch Master: Railway',
          desc: 'Our first game launched on the App Store and Google Play. A minimalist puzzle built on flipping railway switches at the right moment.',
        },
        ardekostudios: {
          title: 'ardekostudios.com',
          desc: 'The studio\'s own site went live — built on React 19, Vite 8 and Tailwind v4, bilingual TR/EN.',
        },
        sarteks: {
          title: 'Sarteks Makina',
          desc: 'The corporate site for Sarteks Makina — Adana-based, supplying the world\'s leading textile machinery, consumables and after-sales service to the Turkish spinning industry for over 50 years. Built on Next.js 16, shipped in 10 languages with RTL support.',
        },
        dny: {
          title: 'DNY Bilişim',
          desc: 'A corporate website for DNY Bilişim: services, references, FAQ and remote support pages.',
        },
        decoy: {
          title: 'Decoy',
          desc: 'The deceitful war of seven nations. Real-time area control strategy: what a region broadcasts is not what it actually holds.',
        },
        torpidodan: {
          title: 'Torpidodan',
          desc: 'A used-car trading simulation. You never see a car\'s true value — pay for an inspection to cut the noise.',
        },
        kafa: { title: 'Kafa Kafaya', desc: 'A two-player football game built around physics and headers.' },
        rushville: { title: 'Rushville', desc: 'A mobile puzzle about building roads between neighbourhoods and keeping traffic moving.' },
        skyline: { title: 'Skyline Swinger', desc: 'An endless runner that puts you in the swing of a pendulum above the city.' },
        forza: { title: 'Forza Orbit', desc: 'Follow each ring’s rotation and time your jump to the next one.' },
        apex: { title: 'Apex Shift', desc: 'A browser racing game with a track editor, online races and team management.' },
        erafront: { title: 'Erafront', desc: 'A strategy game for Windows where you defend your base across five ages.' },
        metroray: { title: 'Metroray', desc: 'Couple the wagons and cross uneven terrain without losing your cargo.' },
        mobileKit: { title: 'Ardeko Mobile Kit', desc: 'Shared tools for building the iOS and Android versions of our games.' },
        boya: { title: 'Boya Ligi', desc: 'An arena prototype where livestream viewers join teams by colour.' },
        beglobal: { title: 'Be Global Packaging', desc: 'A seven-language packaging catalogue organised by material and format.' },
        baranmakine: { title: 'Baran Makine', desc: 'Visitors can browse jewellery machinery and hand tools and request a quote on Baran Makine’s website in Turkish or English.' },
        koncolos: { title: 'Koncolos', desc: 'A co-op psychological horror game rooted in Turkish mythology. Two to six friends cross Ayazlı Valley together.' },
        metropol: { title: 'METROPOL: OMEGA', desc: 'A co-op horror game set in a blacked-out Istanbul. Four to six players try to get down an apartment building where every floor leads to the same door.' },
      },
    },

    games: {
      eyebrow: 'Games and applications',
      filter: 'Filter by platform', superShot: 'SUPER SHOT READY!',
      platforms: { all: 'All', mobile: 'Mobile', web: 'Web', desktop: 'Desktop' },
      title: 'OUR PROJECTS',
      statusLive: '● Live',
      statusSoon: 'Coming Soon',
      hintBrowser: 'Open in browser or install on desktop',
      hintOneClick: 'No installation required',
      comingToStores: 'Coming soon to app stores',
      reviewsSuffix: 'reviews',
      secret: {
        codename: 'WINDOWS · STRATEGY',
        title: 'ERAFRONT',
        desc: 'Defend your base across five ages, from the Stone Age to the future. Recruit new units and choose when to advance.',
        soon: 'In development',
        folderLabel: 'Classified project folder — open/close',
      },
      items: {
        switch: {
          desc: 'Flip railway switches at just the right moment and get every train to its destination without a crash. A minimalist puzzle that blends reflex and strategy.',
          rating: '5 · 10+',
        },
        ardio: {
          subtitle: 'Meet your friends on the same frequency',
          desc: 'Start a room without an account. Share the link, talk or show your screen. Audio and video travel over encrypted connections, directly between participants when possible. Messages are never stored.',
          linkPrimary: 'START CHATTING',
          linkSecondary: 'Download for Windows',
          linkSecondaryNote: 'Windows 10/11 · 64-bit · Installer',
        },
        forza: {
          desc: 'Launch from ring to ring, land a \'Perfect\' right on the edge. A minimalist, hypnotic arcade built on timing.',
          linkPrimary: 'PLAY',
        },
        apex: {
          desc: 'Draw a track, beat your best lap or invite friends with a room code. Switch to manager mode to make the calls for your team.',
          linkPrimary: 'PLAY',
        },
        lore: {
          title: 'Legend of Rey',
          subtitle: 'Every echo whispers a forgotten truth.',
          desc: 'Follow the echoes of a past that still lingers among the broken pillars. A dark fantasy adventure weaving exploration, combat and story through a handcrafted pixel world.',
        },
        kafa: {
          statusLabel: 'In development',
          soonNote: 'iOS and Android',
          desc: 'A fast, physics-based head-to-head ball game where two players collide head-on. A competitive mobile experience with trophies, skill cards, and online ranking.',
        },
        rushville: {
          desc: 'Keep a growing city\'s traffic flowing. Connect colorful neighborhoods with roads and untangle the jams — a simple yet deep city puzzle.',
        },
        skyline: {
          desc: 'Swing from web to web across a twilight city. A reflex-driven endless runner built on pendulum physics.',
        },
        decoy: {
          subtitle: 'Hide your strength, mislead your enemy',
          desc: 'Seven nations share one map in this online strategy game. Can you trust the strength your rival broadcasts? Read the bluff and close the encirclement.',
          linkPrimary: 'PLAY',
        },
        torpidodan: {
          subtitle: 'You never see the true value',
          desc: 'A used-car trading simulation. A car\'s real worth stays hidden from you; all you get is a noisy estimate. Pay for an inspection to cut the noise — or take the risk and pay for it at the negotiating table.',
        },
      },
      scenes: {
        decoy: { broadcast: 'BROADCAST', real: 'ACTUAL' },
        torpidodan: {
          levels: ['AT A GLANCE', 'BASIC INSPECTION', 'FULL INSPECTION'],
          bands: ['±51%', '±22%', '±7%'],
          ask: 'ASKING PRICE',
          pct: '{n}%',
          same: 'Asking price matches the estimate',
          inside: 'Asking price {p} {dir} the estimate · inside the band',
          up: 'above',
          down: 'below',
          above: 'Asking price {p} above the estimate — looks pricey',
          flags: {
            tramerHidden: 'Hidden damage record: {tl}',
            kmRollback: 'Odometer rolled back',
            swappedEngine: 'Engine swapped',
          },
          dealLine: 'Deal struck — {tl}',
        },
      },
    },

    contact: {
      eyebrow: 'Reach Out',
      title: 'CONTACT',
      lead: 'Get in touch with feedback on a game, a press enquiry or an idea for working together.',
      cards: [
        { kind: 'email', icon: '✉️', label: 'Email', value: 'info@ardekostudios.com', href: 'mailto:info@ardekostudios.com' },
        { kind: 'instagram', icon: '📸', label: 'INSTAGRAM', value: '@ardekostudios', href: 'https://www.instagram.com/ardekostudios/' },
        { kind: 'location', icon: '📍', label: 'Location', value: 'Istanbul, Turkey' },
      ],
      responseNote: 'We welcome messages in Turkish and English',
      form: {
        nameLabel: 'Your name',
        namePlaceholder: 'Your full name',
        emailLabel: 'Email',
        emailPlaceholder: 'name@example.com',
        messageLabel: 'Your message',
        messagePlaceholder: 'Hi, I\'d like to get in touch...',
        send: 'Send →',
        sending: 'Sending...',
        serverError: 'Something went wrong. Please try again or email us directly.',
        errors: {
          name: 'Name is required',
          email: 'Email is required',
          emailInvalid: 'Enter a valid email',
          message: 'Message is required',
        },
        successTitle: 'Message received!',
        successBody: 'We\'ll get back to you as soon as possible.',
        sendAnother: 'Send another message',
      },
    },

    footer: {
      desc: 'Building games and software in Istanbul since 2023. On mobile, in the browser and on desktop.',
      social: 'Social',
      legal: 'Legal',
      privacy: 'Privacy Policy',
      rights: 'All rights reserved.',
      toTop: 'Back to top',
    },
  },
};

export const LANGS = ['tr', 'en'];
