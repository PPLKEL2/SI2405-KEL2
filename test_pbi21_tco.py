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
    # chrome_options.add_argument("--headless=new")
    chrome_options.add_argument("--window-size=1440,900")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--disable-dev-shm-usage")

    d = webdriver.Chrome(options=chrome_options)
    d.implicitly_wait(5)
    yield d
    d.quit()


# --- KEL2-179: Membuat Form Pemilihan Periode Kepemilikan ---
def test_tc01_form_pemilihan_periode_kepemilikan(driver):
    """Memastikan user dapat memilih periode kepemilikan melalui preset (3, 5, 7, 10 th) & input angka."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    years_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-years-input"]')))
    preset_10 = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-period-preset-10"]')))

    assert years_input.is_displayed()
    driver.execute_script("arguments[0].click();", preset_10)
    time.sleep(0.5)

    badge = driver.find_element(By.CSS_SELECTOR, '[data-testid="tco-years-badge"]')
    assert "10 tahun" in badge.text.lower()


# --- KEL2-180: Menyediakan Data Komponen Biaya Kendaraan ---
def test_tc02_data_komponen_biaya_kendaraan_tersedia(driver):
    """Memastikan pilihan kendaraan BBM, EV, tarif energi, dan insentif EV termuat dari backend."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    ice_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ice-select"]'))))
    ev_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ev-select"]'))))
    fuel_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-fuel-select"]'))))
    pln_select = Select(wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-pln-select"]'))))

    assert len(ice_select.options) >= 3
    assert len(ev_select.options) >= 2
    assert len(fuel_select.options) >= 1
    assert len(pln_select.options) >= 1


# --- KEL2-181 & KEL2-182: Menghitung Total & Menampilkan Rincian Biaya Transparan ---
def test_tc03_rincian_komponen_biaya_transparan(driver):
    """Memastikan seluruh komponen biaya (Harga Beli, Energi, Perawatan, Pajak) tampil transparan."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    table = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-breakdown-table"]')))
    assert table.is_displayed()

    for key in ["purchase", "energy", "maintenance", "tax"]:
        row = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, f'[data-testid="tco-component-row-{key}"]')))
        assert "rp" in row.text.lower()


# --- KEL2-183: Membandingkan Total Biaya dan Menampilkan Selisih ---
def test_tc04_perbandingan_total_dan_selisih_biaya(driver):
    """Memastikan total BBM, total EV, selisih total biaya, dan kesimpulan ekonomis tampil akurat."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    ice_total = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ice-total"]')))
    ev_total = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-ev-total"]')))
    diff_total = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-difference-total"]')))
    banner = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-recommendation-banner"]')))

    assert "rp" in ice_total.text.lower()
    assert "rp" in ev_total.text.lower()
    assert "rp" in diff_total.text.lower()
    assert len(banner.text) > 10


def test_tc05_validasi_periode_tidak_valid(driver):
    """Memastikan sistem menolak periode kepemilikan tidak valid (misal 0 tahun)."""
    driver.get(TCO_URL)
    wait = WebDriverWait(driver, 10)

    years_input = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-years-input"]')))
    driver.execute_script("""
        var el = arguments[0];
        var lastVal = el.value;
        el.value = '0';
        if (el._valueTracker) el._valueTracker.setValue(lastVal);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    """, years_input)

    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="tco-submit-btn"]')))
    driver.execute_script("arguments[0].click();", submit_btn)

    error_alert = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="tco-error-alert"]')))
    assert "periode kepemilikan" in error_alert.text.lower() or "tidak valid" in error_alert.text.lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
