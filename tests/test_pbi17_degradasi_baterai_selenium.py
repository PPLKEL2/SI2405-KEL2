import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:3000"
PAGE_URL = f"{BASE_URL}/kalkulator/degradasi-baterai"


# 1. Fixture: Setup & Teardown Browser
@pytest.fixture
def driver():
    d = webdriver.Chrome()
    d.set_window_size(1440, 900)
    d.get(PAGE_URL)
    yield d
    d.quit()


# 2. Fungsi Pembantu
def isi_input(driver, test_id, nilai):
    el = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, f'[data-testid="{test_id}"]'))
    )
    el.send_keys(Keys.CONTROL, "a")
    el.send_keys(Keys.BACKSPACE)
    if nilai != "":
        el.send_keys(str(nilai))


def hitung_degradasi(driver, kapasitas, model_id, tahun):
    Select(
        WebDriverWait(driver, 10).until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="degradation-model-select"]'))
        )
    ).select_by_value(model_id)
    isi_input(driver, "initial-capacity-input", kapasitas)
    isi_input(driver, "projection-years-input", tahun)
    driver.find_element(By.CSS_SELECTOR, '[data-testid="calculate-button"]').click()


# ============================================================
# PBI 17 (KEL2-81): Estimasi Penurunan Kapasitas Baterai EV
# ============================================================

# TC.DGR.001: Akses halaman tanpa login & form tampil
def test_dgr_001_akses_halaman_dan_form_tampil(driver):
    assert "/login" not in driver.current_url
    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="initial-capacity-input"]'))
    )
    assert driver.find_element(By.CSS_SELECTOR, '[data-testid="degradation-model-select"]').is_displayed()
    assert driver.find_element(By.CSS_SELECTOR, '[data-testid="projection-years-input"]').is_displayed()
    assert driver.find_element(By.CSS_SELECTOR, '[data-testid="calculate-button"]').is_displayed()


# TC.DGR.004: Penanda hasil sebagai estimasi simulasi
def test_dgr_004_penanda_estimasi_tampil(driver):
    badge = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="estimation-badge"]'))
    ).text
    disclaimer = driver.find_element(By.CSS_SELECTOR, '[data-testid="estimation-disclaimer"]').text
    assert "estimasi" in badge.lower()
    assert "estimasi" in disclaimer.lower()


# TC.DGR.002, 003, 005, 006, 007: Parametrize Positif & Negatif
@pytest.mark.parametrize(
    "kapasitas,model_id,tahun,expected",
    [
        ("40", "lfp_standard", "5", "37,00 kWh"),      # TC.DGR.002: LFP 5 tahun
        ("50", "nmc_standard", "10", "40,00 kWh"),     # TC.DGR.003: NMC 10 tahun
        ("", "lfp_standard", "5", "error"),            # TC.DGR.005: Kapasitas kosong
        ("abcd", "lfp_standard", "5", "error"),        # TC.DGR.006: Kapasitas huruf
        ("40", "lfp_standard", "0", "error"),          # TC.DGR.007: Periode 0 tahun
    ],
    ids=["TC.DGR.002", "TC.DGR.003", "TC.DGR.005", "TC.DGR.006", "TC.DGR.007"],
)
def test_pbi17_degradasi_baterai(driver, kapasitas, model_id, tahun, expected):
    hitung_degradasi(driver, kapasitas, model_id, tahun)

    if expected != "error":
        WebDriverWait(driver, 10).until(
            lambda d: expected
            in d.find_element(By.CSS_SELECTOR, '[data-testid="projected-capacity-result"]').text
        )
    else:
        pesan_error = WebDriverWait(driver, 10).until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="validation-message"]'))
        ).text
        assert len(pesan_error) > 0
