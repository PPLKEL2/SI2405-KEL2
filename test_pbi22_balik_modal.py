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
    # chrome_options.add_argument("--headless=new")
    chrome_options.add_argument("--window-size=1440,900")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--disable-dev-shm-usage")

    d = webdriver.Chrome(options=chrome_options)
    d.implicitly_wait(5)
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


# --- KEL2-184, KEL2-185, KEL2-187: Estimasi Waktu Balik Modal dalam Bulan/Tahun ---
def test_tc01_estimasi_waktu_balik_modal_tercapai(driver):
    """Memastikan sistem mengambil investasi awal & penghematan berkala serta menampilkan estimasi balik modal."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    duration = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-duration-result"]')))
    gap_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-initial-gap"]')))
    savings_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-monthly-savings"]')))

    assert "bulan" in duration.text.lower() or "tahun" in duration.text.lower()
    assert "rp" in gap_el.text.lower()
    assert "rp" in savings_el.text.lower()


# --- KEL2-186: Menangani Kondisi Tidak Tercapai dalam Periode Simulasi ---
def test_tc02_kondisi_melewati_periode_simulasi(driver):
    """Memastikan sistem menampilkan status jelas ketika waktu balik modal melebihi periode simulasi."""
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


# --- KEL2-186: Menangani Kondisi Investasi Tidak Kembali (Penghematan <= 0) ---
def test_tc03_kondisi_investasi_tidak_kembali(driver):
    """Memastikan sistem menampilkan status merah 'Investasi Tidak Dapat Kembali' bila penghematan <= 0."""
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


# --- KEL2-188: Menampilkan Asumsi Perhitungan & Validasi ---
def test_tc04_asumsi_dan_rumus_perhitungan_tampil(driver):
    """Memastikan rumus perhitungan dan daftar asumsi tampil secara transparan."""
    driver.get(PAYBACK_URL)
    wait = WebDriverWait(driver, 10)

    panel = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-assumptions-panel"]')))
    formula = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="payback-formula-text"]')))

    assert panel.is_displayed()
    assert "selisih investasi awal" in formula.text.lower()
    assert "penghematan" in formula.text.lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
