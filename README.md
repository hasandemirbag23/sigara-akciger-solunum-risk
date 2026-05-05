# Sigara Kullanımı ve Akciğer Ölçümleri ile Solunum Hastalığı Risk Analizi

NHANES (CDC) halk sağlığı verisi üzerinde eğitilmiş makine öğrenmesi modelleri ile **düşük / orta / yüksek solunum riski** tahmini yapan tam yığın (full-stack) bir uygulama. Mobil (Expo), web (Vite + React) ve REST API katmanları aynı backend’i kullanır.

## Özellikler

- **3 sınıflı risk:** Düşük, Orta, Yüksek (hibrit etiket: klinik tanı + GOLD FEV1/FVC eşikleri)
- **İki model:** Random Forest ve XGBoost (+ SMOTE, dengeli sınıf ağırlığı)
- **Girdiler:** Spirometri (FEV1, FVC, PEF, FEF25-75), sigara kullanımı, yaş, cinsiyet; sunucuda FEV1/FVC oranı hesaplanır
- **Performans paneli:** Accuracy, balanced accuracy, macro F1, karışıklık matrisi, ROC-AUC, özellik önemleri
- **Katmanlı mimari:** İstemci → Express (:5050) → FastAPI (:8000) → eğitilmiş `.pkl` modeller

## Mimari

```
┌─────────────────┐     ┌─────────────────┐
│  Expo (mobil)   │     │  Vite (web)     │
└────────┬────────┘     └────────┬────────┘
         │  POST /tahmin          │  /api → proxy
         └──────────┬─────────────┘
                    ▼
         ┌──────────────────────┐
         │  Express  :5050        │
         └──────────┬───────────┘
                    ▼
         ┌──────────────────────┐
         │  FastAPI  :8000      │
         │  RF / XGB  .pkl      │
         └──────────────────────┘
```

Canlı tahmin sırasında **veri indirilmez** ve **model yeniden eğitilmez**; sadece `server/models/` altındaki dosyalar RAM’de kullanılır.

## Gereksinimler

- Node.js 18+
- Python 3.10+ (sanal ortam önerilir)
- npm

## Kurulum

```bash
# Depoyu klonla
git clone https://github.com/hasandemirbag23/sigara-akciger-solunum-risk.git
cd sigara-akciger-solunum-risk

# Node bağımlılıkları (kök + web)
npm install
npm install --prefix web

# Python bağımlılıkları
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r server/requirements.txt
```

Modeller repoda hazırsa `train-models` atlanabilir. Yoksa:

```bash
npm run train-models
```

Bu komut CDC NHANES verisini indirir, eğitir ve `server/models/` dosyalarını üretir.

## Çalıştırma

İki terminalde backend:

```bash
npm run model-api   # Python :8000
npm run api         # Express :5050
```

### Mobil (Expo)

```bash
cp .env.example .env
npm run set-api-url    # Mac IP → .env (telefon ile aynı Wi-Fi)
npm start
```

### Web

```bash
npm run web:dev   # http://localhost:5173
```

## Ortam değişkenleri

| Dosya | Açıklama |
|--------|----------|
| `.env` | `EXPO_PUBLIC_API_BASE_URL=http://<MAC_IP>:5050` (mobil) |
| `web/.env` | İsteğe bağlı `VITE_API_BASE_URL` (varsayılan `/api` proxy) |

`.env` dosyasını commit etmeyin; `.env.example` şablon olarak verilmiştir.

## Veri ve etiketleme

- **Kaynak:** NHANES 2007–2011 (SPX, SMQ, MCQ, DEMO)
- **Hedef:** KOAH/amfizem veya düşük FEV1/FVC → yüksek; astım veya ara oran → orta; diğer → düşük
- **Eğitim:** %80 train / %20 test (stratify), train’de IQR kırpma + SMOTE, test gerçek dağılım
- **Karar:** `argmax(predict_proba)`

## Model performansı (test, özet)

| Model | Accuracy | Balanced Acc. | Macro F1 |
|--------|----------|---------------|----------|
| Random Forest | ~%81,5 | ~%59,3 | ~%62,4 |
| XGBoost + SMOTE | ~%78,5 | ~%59,5 | ~%60,1 |

Azınlık sınıfları (özellikle yüksek risk) zorlandığı için accuracy tek başına yeterli değildir; balanced accuracy ve macro F1 birlikte raporlanır.

## Proje yapısı

```
├── App.js                 # Expo mobil arayüz
├── src/                   # Ortak form/metrik bileşenleri
├── web/                   # Vite React web arayüzü
├── server/
│   ├── train_from_pdf.py  # Veri indirme + eğitim
│   ├── model_service.py   # FastAPI tahmin API
│   ├── index.js           # Express köprü API
│   └── models/            # .pkl + metrics.json
└── scripts/               # API URL yardımcıları
```

## NPM komutları

| Komut | Açıklama |
|--------|----------|
| `npm run train-models` | NHANES’ten eğitim, model/metrik üretimi |
| `npm run model-api` | FastAPI (8000) |
| `npm run api` | Express (5050) |
| `npm start` | Expo mobil |
| `npm run web:dev` | Web geliştirme sunucusu |
| `npm run set-api-url` | Mobil `.env` API adresi |

## Lisans ve uyarı

Bu proje **eğitim / araştırma** amaçlıdır; klinik tanı veya tedavi kararı yerine geçmez. Gerçek hasta yönetimi için hekim değerlendirmesi şarttır.

## Geliştirici

Hasan Demirbağ — [GitHub @hasandemirbag23](https://github.com/hasandemirbag23)
