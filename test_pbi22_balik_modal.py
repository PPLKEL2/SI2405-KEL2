"""
========================================================================================
Test Suite Automasi E2E Selenium - PBI 22 (Fitri Novianti - 102042400068)
Proyek: MobilitiQ (Platform Analisis & Transisi Kendaraan Listrik)
Framework: PyTest + Selenium WebDriver

PBI 22: Analisis Waktu Balik Modal (Payback Period / Break-Even Point) EV
- KEL2-184 : Mengambil Data Investasi Awal dan Penghematan Berkala
- KEL2-185 : Mengimplementasikan Perhitungan Waktu Balik Modal
- KEL2-186 : Menangani Kondisi Investasi Tidak Kembali
- KEL2-187 : Menampilkan Estimasi Waktu Balik Modal
- KEL2-188 : Menampilkan Asumsi Perhitungan dan Memvalidasi Hasil Perhitungan

Total Test Case: 8 (5 Positive, 3 Negative) — 1-to-1 dengan Excel Test Case
========================================================================================
"""

import time
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:3000"
PAYBACK_URL = f"{BASE_URL}/kalkulator/balik-modal"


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
    # Login akun Pengguna karena Balik Modal merupakan fitur anggota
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


# --- TC.BEP.001.001 [Positive] KEL2-184 & KEL2-185: Estimasi Balik Modal Mode Profil ---
def test_tc01_estimasi_waktu_balik_modal_tercapai(driver):
    """[Positive] Memastikan sistem mengambil investasi awal & penghematan profil kendaraan dan menampilkan estimasi balik modal."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    duration = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-duration-result"]')))
    gap_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-initial-gap"]')))
    savings_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-monthly-savings"]')))

    assert "bulan" in duration.text.lower() or "tahun" in duration.text.lower()
    assert "rp" in gap_el.text.lower()
    assert "rp" in savings_el.text.lower()


# --- TC.BEP.001.002 [Positive] KEL2-184 & KEL2-185: Skenario Langsung Untung (Tahun ke-0) ---
def test_tc02_skenario_langsung_untung_sejak_awal(driver):
    """[Positive] Memastikan status IMMEDIATE tampil rapi beserta format -Rp saat selisih investasi awal EV <= BBM."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    manual_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-mode-manual"]')))
    driver.execute_script("arguments[0].click();", manual_btn)

    gap_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-gap"]')))
    savings_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-savings"]')))

    set_react_input(driver, gap_input, "-3250000")
    set_react_input(driver, savings_input, "500000")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)
    time.sleep(0.5)

    card = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-status-card"]')))
    gap_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-initial-gap"]')))
    assert card.get_attribute("data-status") == "IMMEDIATE"
    assert gap_el.text.strip().startswith("-Rp")


# --- TC.BEP.002.001 [Positive] KEL2-186: Balik Modal Melewati Periode Simulasi ---
def test_tc03_kondisi_melewati_periode_simulasi(driver):
    """[Positive] Memastikan status peringatan tampil ketika waktu balik modal melebihi periode simulasi."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    manual_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-mode-manual"]')))
    driver.execute_script("arguments[0].click();", manual_btn)

    gap_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-gap"]')))
    savings_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-savings"]')))
    period_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-period-input"]')))

    set_react_input(driver, gap_input, "60000000")
    set_react_input(driver, savings_input, "600000")
    set_react_input(driver, period_input, "5")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)
    time.sleep(0.5)

    card = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-status-card"]')))
    assert card.get_attribute("data-status") == "EXCEEDS_SIMULATION_PERIOD"
    assert "tidak tercapai" in card.text.lower()


# --- TC.BEP.002.002 [Negative] KEL2-186: Investasi Tidak Dapat Kembali (Penghematan <= 0) ---
def test_tc04_kondisi_investasi_tidak_kembali(driver):
    """[Negative] Memastikan status merah 'Investasi Tidak Dapat Kembali' tampil bila penghematan bulanan <= 0."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    manual_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-mode-manual"]')))
    driver.execute_script("arguments[0].click();", manual_btn)

    gap_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-gap"]')))
    savings_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-savings"]')))

    set_react_input(driver, gap_input, "15000000")
    set_react_input(driver, savings_input, "-50000")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)
    time.sleep(0.5)

    card = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-status-card"]')))
    assert card.get_attribute("data-status") == "NEVER_RECOVERED"
    assert "tidak dapat kembali" in card.text.lower()


# --- TC.BEP.003.001 [Negative] KEL2-185: Validasi Periode Simulasi Tidak Valid (0 Tahun) ---
def test_tc05_validasi_periode_simulasi_tidak_valid(driver):
    """[Negative] Memastikan sistem menolak input periode simulasi 0 tahun dan menampilkan pesan validasi."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    period_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-period-input"]')))
    set_react_input(driver, period_input, "0")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)

    error_alert = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-error-alert"]')))
    assert "periode" in error_alert.text.lower() or "tidak valid" in error_alert.text.lower()


# --- TC.BEP.003.002 [Negative] KEL2-185: Validasi Angka Ekstrem (Anti Overflow) ---
def test_tc06_validasi_angka_ekstrem_overflow(driver):
    """[Negative] Memastikan sistem menolak input angka ekstrem (> Rp 50 Miliar) agar tampilan tidak overflow."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    manual_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-mode-manual"]')))
    driver.execute_script("arguments[0].click();", manual_btn)

    gap_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-gap"]')))
    savings_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-manual-savings"]')))

    set_react_input(driver, gap_input, "999999999999999999999999")
    set_react_input(driver, savings_input, "500000")

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)

    error_alert = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-error-alert"]')))
    assert "50 miliar" in error_alert.text.lower() or "rentang" in error_alert.text.lower()


# --- TC.BEP.004.001 [Positive] KEL2-187 & KEL2-188: Timeline, Rumus & Asumsi Transparan ---
def test_tc07_timeline_asumsi_dan_rumus_tampil(driver):
    """[Positive] Memastikan tabel timeline pemulihan, rumus perhitungan, dan daftar asumsi tampil transparan."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    timeline_table = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-timeline-table"]')))
    panel = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-assumptions-panel"]')))
    formula = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-formula-text"]')))

    assert timeline_table.is_displayed()
    assert panel.is_displayed()
    assert "selisih investasi awal" in formula.text.lower()
    assert "penghematan" in formula.text.lower()


# --- TC.BEP.004.002 [Positive] KEL2-184 & KEL2-187: Sinkronisasi TCO & Tombol Reset ---
def test_tc08_sinkronisasi_tco_dan_tombol_reset(driver):
    """[Positive] Memastikan sinkronisasi query ?from=tco menampilkan banner info dan tombol Reset mengembalikan periode 5 th."""
    driver.get(f"{PAYBACK_URL}?from=tco&years=7&cat=Motor&dist=60")
    wait = WebDriverWait(driver, 10)

    banner = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-synced-banner"]')))
    assert "tersinkronisasi" in banner.text.lower()

    period_badge = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-period-badge"]')))
    assert "7 tahun" in period_badge.text.lower()

    reset_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="payback-reset-btn"]')))
    driver.execute_script("arguments[0].click();", reset_btn)
    time.sleep(0.4)

    period_badge_after = driver.find_element(By.CSS_SELECTOR, '[data-testid="payback-period-badge"]')
    assert "5 tahun" in period_badge_after.text.lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
