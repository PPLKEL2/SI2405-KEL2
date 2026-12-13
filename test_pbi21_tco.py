"""
========================================================================================
Test Suite Automasi E2E Selenium - PBI 21 (Fitri Novianti - 102042400068)
Proyek: MobilitiQ (Platform Analisis & Transisi Kendaraan Listrik)
Framework: PyTest + Selenium WebDriver

PBI 21: Perbandingan Total Biaya Kepemilikan (TCO) Kendaraan BBM dan EV Multi-Tahun
- KEL2-179 : Membuat Form Pemilihan Periode Kepemilikan
- KEL2-180 : Menyediakan Data Komponen Biaya Kendaraan
- KEL2-181 : Menghitung Total Biaya Kepemilikan BBM dan EV
- KEL2-182 : Menampilkan Rincian Biaya Secara Transparan
- KEL2-183 : Membandingkan Total Biaya dan Menampilkan Selisih

Total Test Case: 8 (6 Positive, 2 Negative) — 1-to-1 dengan Excel Test Case
========================================================================================
"""

import time
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait, Select
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:3000"
TCO_URL = f"{BASE_URL}/kalkulator/tco"


@pytest.fixture(scope="function")
def driver():
    chrome_options = Options()
    # Hapus komentar di bawah jika ingin menjalankan headless tanpa GUI Chrome:
    # chrome_options.add_argument("--headless=new")
    chrome_options.add_argument("--window-size=1440,900")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--disable-dev-shm-usage")

    d = webdriver.Chrome(options=chrome_options)
    d.implicitly_wait(5)
    # Login akun Pengguna karena TCO merupakan fitur anggota
    d.get(f"{BASE_URL}/login")
    wait = WebDriverWait(d, 10)
    wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="login-email"]'))).send_keys("pengguna@mobilitiq.id")
    d.find_element(By.CSS_SELECTOR, '[data-testid="login-password"]').send_keys("Pengguna123!")
    d.find_element(By.CSS_SELECTOR, '[data-testid="login-submit"]').click()
    wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="navbar-role-badge"]')))
    yield d
    d.quit()


def set_react_input(driver, element, value: str):
    driver.execute_script(
        """
        var el = arguments[0];
        var lastVal = el.value;
        el.value = arguments[1];
        if (el._valueTracker) el._valueTracker.setValue(lastVal);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        """,
        element,
        value,
    )


# --- TC.TCO.001.001 [Positive] KEL2-179: Form Pemilihan Periode Kepemilikan ---
def test_tc01_form_pemilihan_periode_kepemilikan(driver):
    """[Positive] Memastikan user dapat memilih periode kepemilikan melalui preset (3, 5, 7, 10 th) & input angka."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    years_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-years-input"]')))
    preset_10 = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-period-preset-10"]')))

    assert years_input.is_displayed()
    driver.execute_script("arguments[0].click();", preset_10)
    time.sleep(0.5)

    badge = driver.find_element(By.CSS_SELECTOR, '[data-testid="tco-years-badge"]')
    assert "10 tahun" in badge.text.lower()


# --- TC.TCO.001.002 [Negative] KEL2-179: Validasi Periode Tidak Valid ---
def test_tc02_validasi_periode_tidak_valid(driver):
    """[Negative] Memastikan sistem menolak periode kepemilikan tidak valid (0 tahun)."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    years_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-years-input"]')))
    set_react_input(driver, years_input, "0")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)

    error_alert = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-error-alert"]')))
    assert "periode kepemilikan" in error_alert.text.lower() or "tidak valid" in error_alert.text.lower()


# --- TC.TCO.002.001 [Positive] KEL2-180: Ketersediaan Data Komponen Biaya ---
def test_tc03_data_komponen_biaya_kendaraan_tersedia(driver):
    """[Positive] Memastikan pilihan BBM, EV, tarif BBM Superadmin, dan insentif EV termuat dari backend."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    ice_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ice-select"]'))))
    ev_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ev-select"]'))))
    fuel_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-fuel-select"]'))))
    incentive_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-incentive-select"]'))))

    assert len(ice_select.options) >= 3
    assert len(ev_select.options) >= 2
    assert len(fuel_select.options) >= 1
    assert len(incentive_select.options) >= 1


# --- TC.TCO.002.002 [Positive] KEL2-180: Ganti Kategori Mobil & Skema Baterai ---
def test_tc04_ganti_kategori_mobil_dan_skema_baterai(driver):
    """[Positive] Memastikan kategori Mobil memfilter unit & insentif mobil serta tombol Beli Putus/Sewa Baterai bekerja."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    mobil_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-cat-mobil"]')))
    driver.execute_script("arguments[0].click();", mobil_btn)
    time.sleep(0.5)

    ev_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ev-select"]'))))
    ev_names = " ".join(opt.text.lower() for opt in ev_select.options)
    assert "wuling" in ev_names or "byd" in ev_names or "hyundai" in ev_names

    buyout_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-battery-buyout"]')))
    driver.execute_script("arguments[0].click();", buyout_btn)
    time.sleep(0.4)

    battery_row = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-component-row-battery"]')))
    assert "beli putus" in battery_row.text.lower()


# --- TC.TCO.002.003 [Negative] KEL2-180: Validasi Jarak Tempuh Negatif ---
def test_tc05_validasi_jarak_tempuh_negatif(driver):
    """[Negative] Memastikan sistem menolak input jarak tempuh harian <= 0 (-10 km/hari)."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    dist_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-distance-input"]')))
    set_react_input(driver, dist_input, "-10")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)

    error_alert = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-error-alert"]')))
    assert "jarak" in error_alert.text.lower() or "tidak valid" in error_alert.text.lower()


# --- TC.TCO.003.001 [Positive] KEL2-181 & KEL2-182: Rincian 5 Komponen & Panel Rumus ---
def test_tc06_rincian_komponen_dan_panel_rumus_transparan(driver):
    """[Positive] Memastikan 5 komponen biaya (Beli, Energi, Perawatan, Pajak, Baterai) & panel rumus tampil transparan."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    table = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-breakdown-table"]')))
    assert table.is_displayed()

    for key in ["purchase", "energy", "maintenance", "tax", "battery"]:
        row = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, f'[data-testid="tco-component-row-{key}"]')))
        assert "rp" in row.text.lower()

    formula_panel = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-formula-panel"]')))
    assert "tco bbm" in formula_panel.text.lower() and "tco ev" in formula_panel.text.lower()


# --- TC.TCO.004.001 [Positive] KEL2-183: Perbandingan Total, Selisih & Proyeksi Tahunan ---
def test_tc07_perbandingan_total_selisih_dan_proyeksi_tahunan(driver):
    """[Positive] Memastikan total BBM, total EV, selisih biaya, rekomendasi, dan tabel proyeksi tahunan tampil akurat."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    ice_total = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ice-total"]')))
    ev_total = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ev-total"]')))
    diff_total = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-difference-total"]')))
    banner = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-recommendation-banner"]')))
    yearly_table = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-yearly-table"]')))

    assert "rp" in ice_total.text.lower()
    assert "rp" in ev_total.text.lower()
    assert "rp" in diff_total.text.lower()
    assert len(banner.text) > 10
    assert "tahun 0" in yearly_table.text.lower()


# --- TC.TCO.004.002 [Positive] KEL2-183: Tombol Reset & Sinkronisasi 1-Klik ke Balik Modal ---
def test_tc08_reset_dan_sinkronisasi_ke_balik_modal(driver):
    """[Positive] Memastikan tombol Reset mengembalikan periode 5 th dan link Analisis Balik Modal menyinkronkan data ke PBI 22."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    preset_7 = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-period-preset-7"]')))
    driver.execute_script("arguments[0].click();", preset_7)
    time.sleep(0.4)

    reset_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-reset-btn"]')))
    driver.execute_script("arguments[0].click();", reset_btn)
    time.sleep(0.4)
    badge = driver.find_element(By.CSS_SELECTOR, '[data-testid="tco-years-badge"]')
    assert "5 tahun" in badge.text.lower()

    to_payback = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-to-payback-link"]')))
    driver.execute_script("arguments[0].click();", to_payback)

    synced_banner = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-synced-banner"]')))
    assert "/kalkulator/balik-modal" in driver.current_url
    assert "tersinkronisasi" in synced_banner.text.lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
