# Dokumen Perhitungan Manual & Penjelasan Rumus
## PBI 21 (Total Biaya Kepemilikan / TCO Multi-Tahun) & PBI 22 (Analisis Waktu Balik Modal / Payback Period)

- **Proyek**: MobilitiQ — Platform Analisis & Transisi Kendaraan Listrik
- **Penyusun**: Fitri Novianti (`102042400068`)
- **Kelas / Kelompok**: SI2405 — Kelompok 2
- **Keterkaitan Modul**: Terintegrasi dengan parameter regulasi **PBI 09 / KEL2-69 (Manajemen Tarif Energi)** dan **PBI 10 / KEL2-68 (Manajemen Insentif & Pajak EV)**

---

## 1. Latar Belakang Perhitungan Manual Sebelum Implementasi Web

Sebelum fitur kalkulator web dibangun, dilakukan pemodelan matematis dan perhitungan manual terlebih dahulu untuk memastikan:
1. Seluruh komponen biaya kepemilikan kendaraan BBM dan kendaraan listrik (EV) dihitung secara **transparan, adil (*apples-to-apples*), dan sesuai kondisi riil di Indonesia**.
2. Hasil perhitungan web untuk **PBI 21 (TCO Multi-Tahun)** dan **PBI 22 (Waktu Balik Modal)** tervalidasi akurat hingga satuan Rupiah.
3. Seluruh kondisi batas (*edge cases*), seperti **skema sewa baterai vs beli putus**, **insentif khusus Motor vs Mobil**, **waktu balik modal melebihi periode simulasi**, serta **investasi tidak dapat kembali**, tertangani dengan benar.

---

## 2. Keterhubungan Parameter Regulasi Superadmin (PBI 68 & PBI 69)

Seluruh perhitungan manual dan sistem mengacu pada parameter resmi yang dikelola Superadmin:

| Parameter | Nilai Acuan Default | Sumber Modul |
| :--- | :--- | :--- |
| Pertalite (RON 90) | Rp 10.000 / liter | PBI 09 (`KEL2-69`) |
| Pertamax (RON 92) | Rp 12.950 / liter | PBI 09 (`KEL2-69`) |
| PLN Rumah R-1 (1.300–2.200 VA) | Rp 1.444,70 / kWh | PBI 09 (`KEL2-69`) |
| Tarif Acuan SPKLU Publik | Rp 2.466 / kWh | PBI 09 (`KEL2-69`) |
| Subsidi Pembelian Motor Listrik (Khusus Motor) | Rp 7.000.000 (potongan langsung) | PBI 10 (`KEL2-68`) |
| Insentif PPN DTP 10% (Khusus Mobil) | 10% dari Harga OTR | PBI 10 (`KEL2-68`) |
| Pembebasan PKB & BBN-KB EV (Semua EV) | PKB 0% (hanya SWDKLLJ) | PBI 10 (`KEL2-68`) |

---

## 3. PBI 21 (`KEL2-179` – `KEL2-183`): Perhitungan Manual TCO Multi-Tahun

### 3.1 Rumus Matematis

Diketahui:
- $N$ = Periode kepemilikan (tahun, $1 \le N \le 15$)
- $d$ = Jarak tempuh harian ($\text{km/hari}$), sehingga jarak tahunan $D_{\text{th}} = d \times 365$
- $p_{\text{home}}$ = Porsi *charging* di rumah ($0\% - 100\%$)

**1. Tarif Listrik Campuran EV (*Blended Tariff*):**
$$T_{\text{blend}} = \left(T_{\text{PLN}} \times \frac{p_{\text{home}}}{100}\right) + \left(T_{\text{SPKLU}} \times \left(1 - \frac{p_{\text{home}}}{100}\right)\right)$$

**2. Total Biaya Kepemilikan Kendaraan BBM ($\text{TCO}_{\text{BBM}}$):**
$$\text{Energi}_{\text{BBM/th}} = \frac{D_{\text{th}}}{\text{Efisiensi (km/l)}} \times \text{Harga BBM/liter}$$
$$\text{TCO}_{\text{BBM}}(N) = \text{OTR}_{\text{BBM}} + \left(\text{Energi}_{\text{BBM/th}} + \text{Perawatan}_{\text{BBM/th}} + \text{Pajak}_{\text{BBM/th}}\right) \times N$$

**3. Total Biaya Kepemilikan Kendaraan Listrik ($\text{TCO}_{\text{EV}}$):**
$$\text{OTR}_{\text{EV, bersih}} = \max(0,\; \text{OTR}_{\text{EV}} - \text{Potongan Insentif/Subsidi})$$
$$\text{Energi}_{\text{EV/th}} = \frac{D_{\text{th}} \times \text{Konsumsi (kWh/100 km)}}{100} \times T_{\text{blend}}$$
$$\text{Baterai}_{\text{EV}}(N) = \begin{cases} \text{Sewa Bulanan} \times 12 \times N, & \text{jika Skema Sewa Baterai} \\ \text{Estimasi Ganti Baterai (default Rp 0)}, & \text{jika Skema Beli Putus} \end{cases}$$
$$\text{TCO}_{\text{EV}}(N) = \text{OTR}_{\text{EV, bersih}} + \left(\text{Energi}_{\text{EV/th}} + \text{Perawatan}_{\text{EV/th}} + \text{Pajak}_{\text{EV/th}}\right) \times N + \text{Baterai}_{\text{EV}}(N)$$

**4. Selisih Total Biaya & Persentase Penghematan:**
$$\text{Selisih Total} = \text{TCO}_{\text{BBM}}(N) - \text{TCO}_{\text{EV}}(N)$$
$$\text{Penghematan (\%)} = \frac{|\text{Selisih Total}|}{\max(\text{TCO}_{\text{BBM}}, \text{TCO}_{\text{EV}})} \times 100\%$$

---

### 3.2 Studi Kasus Perhitungan Manual 1 (Motor — Skema Sewa Baterai)

**Skenario**: **Honda Vario 125 (BBM)** vs **Polytron Fox-R (EV — Sewa Baterai Rp 200.000/bln)**  
**Asumsi**: $N = 5\text{ tahun}$, $d = 50\text{ km/hari}$ ($D_{\text{th}} = 18.250\text{ km/tahun}$, total $91.250\text{ km}$), Pertalite Rp 10.000/L, 85% PLN Rumah Rp 1.444,7/kWh + 15% SPKLU Rp 2.466/kWh, Subsidi Motor Rp 7.000.000.

1. **Tarif Listrik Campuran**:
   $$T_{\text{blend}} = (1.444,7 \times 0,85) + (2.466 \times 0,15) = 1.227,995 + 369,90 = \text{Rp } 1.597,90/\text{kWh}$$

2. **Rincian Biaya BBM (Honda Vario 125 — 48 km/l)**:
   - Harga Beli Awal (OTR): **Rp 24.500.000**
   - Biaya BBM per tahun: $(18.250 \div 48) \times 10.000 = 380,21\text{ L} \times 10.000 = \text{Rp } 3.802.083/\text{th}$ → 5 tahun: **Rp 19.010.415**
   - Perawatan per tahun (oli + busi + servis + ban/rem): $\text{Rp } 1.380.000/\text{th} \times 5 =$ **Rp 6.900.000**
   - Pajak STNK per tahun: $\text{Rp } 350.000/\text{th} \times 5 =$ **Rp 1.750.000**
   - **TOTAL TCO BBM (5 Tahun)** = `24.500.000 + 19.010.415 + 6.900.000 + 1.750.000` = **Rp 52.160.415**

3. **Rincian Biaya EV (Polytron Fox-R — 2,9 kWh/100 km, Sewa Baterai)**:
   - Harga Beli Awal Bersih: `20.500.000 − 7.000.000` = **Rp 13.500.000**
   - Biaya Listrik per tahun: $(18.250 \times 2,9 \div 100 = 529,25\text{ kWh}) \times 1.597,90 = \text{Rp } 845.689/\text{th}$ → 5 tahun: **Rp 4.228.445**
   - Perawatan EV per tahun (servis berkala + ban/rem + cek baterai): $\text{Rp } 450.000/\text{th} \times 5 =$ **Rp 2.250.000**
   - Pajak EV per tahun (PKB 0%, hanya SWDKLLJ): $\text{Rp } 35.000/\text{th} \times 5 =$ **Rp 175.000**
   - Sewa Baterai 5 tahun: $\text{Rp } 200.000/\text{bln} \times 60\text{ bln} =$ **Rp 12.000.000**
   - **TOTAL TCO EV (5 Tahun)** = `13.500.000 + 4.228.445 + 2.250.000 + 175.000 + 12.000.000` = **Rp 32.153.445**

4. **Hasil Perbandingan & Selisih Total**:
   - **Selisih Total (5 Tahun)**: `Rp 52.160.415 − Rp 32.153.445` = **Rp 20.006.970**
   - **Persentase Penghematan**: `(20.006.970 ÷ 52.160.415) × 100%` = **38,4% lebih ekonomis menggunakan EV**

---

### 3.3 Proyeksi Kumulatif Tahun ke Tahun (Studi Kasus 1)

| Tahun | Kumulatif BBM (Rp) | Kumulatif EV (Rp) | Selisih Kumulatif (BBM − EV) | Status |
| :--- | ---: | ---: | ---: | :--- |
| Tahun 0 (Beli Awal) | 24.500.000 | 13.500.000 | +11.000.000 | EV langsung lebih murah |
| Tahun ke-1 | 30.032.083 | 17.230.689 | +12.801.394 | EV lebih hemat |
| Tahun ke-2 | 35.564.166 | 20.961.378 | +14.602.788 | EV lebih hemat |
| Tahun ke-3 | 41.096.249 | 24.692.067 | +16.404.182 | EV lebih hemat |
| Tahun ke-4 | 46.628.332 | 28.422.756 | +18.205.576 | EV lebih hemat |
| **Tahun ke-5** | **52.160.415** | **32.153.445** | **+20.006.970** | **EV lebih hemat 38,4%** |

---

## 4. PBI 22 (`KEL2-184` – `KEL2-188`): Perhitungan Manual Waktu Balik Modal (*Payback Period*)

### 4.1 Rumus Matematis

1. **Selisih Investasi Awal ($G_0$):**
   $$G_0 = (\text{OTR}_{\text{EV}} - \text{Insentif} + \text{Instalasi Charger}) - \text{OTR}_{\text{BBM}}$$
2. **Penghematan Operasional per Bulan ($S_{\text{bln}}$):**
   $$S_{\text{bln}} = \text{Operasional BBM/bln} - \text{Operasional EV/bln}$$
3. **Waktu Balik Modal (*Payback Period*):**
   $$\text{Bulan Balik Modal} = \left\lceil \frac{G_0}{S_{\text{bln}}} \right\rceil, \qquad \text{Tahun Balik Modal} = \frac{G_0 / S_{\text{bln}}}{12}$$

### 4.2 Matriks 4 Kondisi Status Kelayakan Finansial

| Kondisi | Syarat Matematis | Status Sistem |
| :--- | :--- | :--- |
| **1. Langsung Untung** | $G_0 \le 0$ dan $S_{\text{bln}} \ge 0$ | `IMMEDIATE` — 0 bulan (Langsung hemat sejak Tahun ke-0) |
| **2. Balik Modal Tercapai** | $G_0 > 0$, $S_{\text{bln}} > 0$, dan $\text{Bulan} \le 12N$ | `ACHIEVED_WITHIN_PERIOD` — Tercapai dalam periode simulasi |
| **3. Melewati Periode Simulasi** | $G_0 > 0$, $S_{\text{bln}} > 0$, dan $\text{Bulan} > 12N$ | `EXCEEDS_SIMULATION_PERIOD` — Tidak tercapai dalam periode $N$ tahun (menampilkan sisa investasi) |
| **4. Investasi Tidak Kembali** | $S_{\text{bln}} \le 0$ | `NEVER_RECOVERED` — Investasi tidak dapat kembali (tidak ada penghematan bulanan) |

---

### 4.3 Studi Kasus Perhitungan Manual PBI 22 (4 Skenario Uji)

#### Skenario A — Tercapai dalam Periode Simulasi (Motor Beli Putus: Honda Vario 125 vs Alva One XP)
- **Asumsi**: $d = 50\text{ km/hari}$ ($18.250\text{ km/th}$), periode simulasi $N = 5\text{ tahun}$ ($60\text{ bulan}$), Subsidi Motor Rp 7.000.000, Beli Putus (Rp 0/bln).
- **Selisih Investasi Awal ($G_0$)**:
  - EV Bersih = `38.500.000 − 7.000.000 = Rp 31.500.000`
  - $G_0 = 31.500.000 - 24.500.000 =$ **Rp 7.000.000**
- **Penghematan Operasional per Bulan ($S_{\text{bln}}$)**:
  - Operasional BBM/bln = `(3.802.083 + 1.380.000 + 350.000) ÷ 12 = Rp 461.007 / bulan`
  - Biaya listrik EV/th = `(18.250 × 3,1 ÷ 100 = 565,75 kWh) × 1.597,895 = Rp 904.009 / tahun`
  - Operasional EV/bln = `(904.009 + 450.000 + 35.000) ÷ 12 = Rp 115.751 / bulan`
  - $S_{\text{bln}} = 461.007 - 115.751 =$ **Rp 345.256 / bulan** (`Rp 4.143.072 / tahun`)
- **Waktu Balik Modal**:
  $$\frac{7.000.000}{345.256} = 20,27\text{ bulan} \approx \mathbf{21\text{ bulan (1 tahun 9 bulan)}}$$
- **Evaluasi**: $21 \le 60\text{ bulan}$ → **Tercapai dalam Periode Simulasi (Sangat Layak)**. Keuntungan bersih di akhir tahun ke-5 = `(345.256 × 60) − 7.000.000 =` **+Rp 13.715.360**.

#### Skenario B — Tidak Tercapai dalam Periode Simulasi (Mode Manual / Mobil EV Harga Tinggi)
- **Input**: Selisih Investasi Awal $G_0 = \text{Rp } 60.000.000$, Penghematan $S_{\text{bln}} = \text{Rp } 600.000/\text{bln}$, Periode Simulasi $N = 5\text{ tahun}$ ($60\text{ bulan}$).
- **Perhitungan**:
  - Waktu Balik Modal = $60.000.000 \div 600.000 =$ **100 bulan (8 tahun 4 bulan)**.
  - Total penghematan selama 5 tahun (60 bulan) = $600.000 \times 60 = \text{Rp } 36.000.000$ ($60\%$ tertutup).
  - Sisa investasi yang belum tertutup = $60.000.000 - 36.000.000 =$ **Rp 24.000.000**.
- **Status**: `EXCEEDS_SIMULATION_PERIOD` — **Tidak Tercapai dalam Periode 5 Tahun**.

#### Skenario C — Investasi Tidak Dapat Kembali
- **Input**: Selisih Investasi Awal $G_0 = \text{Rp } 15.000.000$, Penghematan $S_{\text{bln}} = -\text{Rp } 50.000/\text{bln}$ (biaya operasional EV lebih tinggi dari BBM).
- **Perhitungan**: Karena $S_{\text{bln}} \le 0$, pembagian tidak menghasilkan pengembalian modal.
- **Status**: `NEVER_RECOVERED` — **Investasi Tidak Dapat Kembali**.

#### Skenario D — Langsung Untung Sejak Tahun ke-0
- **Input**: Polytron Fox-R setelah subsidi (`Rp 13.500.000`) vs Honda Vario 125 (`Rp 24.500.000`), $G_0 = -\text{Rp } 11.000.000 \le 0$ dan $S_{\text{bln}} > 0$.
- **Status**: `IMMEDIATE` — **0 bulan (Langsung hemat sejak hari pertama)**.

---

## 5. Validasi Kesesuaian Perhitungan Manual vs Aplikasi Web

| Skenario Uji | Hasil Hitung Manual | Hasil API & Web MobilitiQ | Status Validasi |
| :--- | :--- | :--- | :--- |
| PBI 21 — TCO BBM 5 Th (Vario 125) | Rp 52.160.415 | Rp 52.160.415 | Sesuai (100%) |
| PBI 21 — TCO EV 5 Th (Fox-R, Subsidi, Sewa) | Rp 32.153.445 | Rp 32.153.445 | Sesuai (100%) |
| PBI 21 — Selisih Total 5 Th | Rp 20.006.970 (38,4%) | Rp 20.006.970 (38,4%) | Sesuai (100%) |
| PBI 22 — Balik Modal Vario vs Alva One XP | 21 bulan (1 th 9 bln) | 21 bulan (1 th 9 bln) | Sesuai (100%) |
| PBI 22 — Melewati Periode (60 jt / 600 rb) | 100 bln (Sisa Rp 24 jt) | 100 bln (Sisa Rp 24 jt) | Sesuai (100%) |
| PBI 22 — Penghematan $\le 0$ | Tidak Dapat Kembali | `NEVER_RECOVERED` | Sesuai (100%) |
