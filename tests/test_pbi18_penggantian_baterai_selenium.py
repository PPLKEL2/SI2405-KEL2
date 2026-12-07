import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:3000"
PAGE_URL = f"{BASE_URL}/kalkulator/penggantian-baterai"


# 1. Fixture: Setup & Teardown Browser
@pytest.fixture
def driver():
    d = webdriver.Chrome()
    d.set_window_size(1440, 900)
    d.get(PAGE_URL)
    WebDriverWait(d, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="total-replacement-cost"]'))
    )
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


def hitung_penggantian(driver, kapasitas, preset_id, tahun):
    Select(
        WebDriverWait(driver, 10).until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="price-preset-select"]'))
        )
    ).select_by_value(preset_id)
    isi_input(driver, "battery-capacity-input", kapasitas)
    isi_input(driver, "horizon-years-input", tahun)
    driver.find_element(By.CSS_SELECTOR, '[data-testid="calculate-replacement-button"]').click()


# ============================================================
# PBI 18 (KEL2-80): Estimasi Biaya Penggantian Baterai EV
# ============================================================

# TC.RPL.004: Pilih unit EV dari katalog (Motor lalu Mobil)
def test_rpl_004_pilih_ev_dari_katalog(driver):
    WebDriverWait(driver, 10).until(
        lambda d: len(Select(d.find_element(By.CSS_SELECTOR, '[data-testid="ev-preset-select"]')).options) > 1
    )
    ev_select = Select(driver.find_element(By.CSS_SELECTOR, '[data-testid="ev-preset-select"]'))
    motor = next(o for o in ev_select.options if "Motor)" in o.text)
    mobil = next(o for o in ev_select.options if "Mobil)" in o.text)

    ev_select.select_by_visible_text(motor.text)
    WebDriverWait(driver, 10).until(
        lambda d: Select(d.find_element(By.CSS_SELECTOR, '[data-testid="price-preset-select"]'))
        .first_selected_option.get_attribute("value") == "lfp_motorcycle_pack"
    )

    ev_select = Select(driver.find_element(By.CSS_SELECTOR, '[data-testid="ev-preset-select"]'))
    ev_select.select_by_visible_text(mobil.text)
    WebDriverWait(driver, 10).until(
        lambda d: Select(d.find_element(By.CSS_SELECTOR, '[data-testid="price-preset-select"]'))
        .first_selected_option.get_attribute("value") == "lfp_car_standard"
    )


# TC.RPL.005: Satuan harga, periode acuan, dan penanda estimasi tampil jelas
def test_rpl_005_satuan_periode_dan_estimasi(driver):
    assert "/ kWh" in driver.find_element(By.CSS_SELECTOR, '[data-testid="price-unit-label"]').text
    assert "2026" in driver.find_element(By.CSS_SELECTOR, '[data-testid="reference-period-badge"]').text
    assert "estimasi" in driver.find_element(By.CSS_SELECTOR, '[data-testid="estimation-badge"]').text.lower()
    assert "estimasi" in driver.find_element(By.CSS_SELECTOR, '[data-testid="estimation-disclaimer"]').text.lower()


# TC.RPL.001, 002, 003, 006, 007, 008: Parametrize Positif & Negatif
@pytest.mark.parametrize(
    "kapasitas,preset_id,tahun,expected",
    [
        ("40", "lfp_car_standard", "8", "Rp 91.500.000"),       # TC.RPL.001: Mobil LFP
        ("37,9", "lfp_car_standard", "8", "Rp 86.880.000"),     # TC.RPL.002: Desimal koma
        ("3,75", "lfp_motorcycle_pack", "3", "Rp 9.500.000"),   # TC.RPL.003: Motor Listrik
        ("", "lfp_car_standard", "8", "error"),                 # TC.RPL.006: Kapasitas kosong
        ("abcd", "lfp_car_standard", "8", "error"),             # TC.RPL.007: Kapasitas huruf
        ("600", "lfp_car_standard", "8", "error"),              # TC.RPL.008: Kapasitas di luar batas
    ],
    ids=["TC.RPL.001", "TC.RPL.002", "TC.RPL.003", "TC.RPL.006", "TC.RPL.007", "TC.RPL.008"],
)
def test_pbi18_penggantian_baterai(driver, kapasitas, preset_id, tahun, expected):
    hitung_penggantian(driver, kapasitas, preset_id, tahun)

    if expected != "error":
        WebDriverWait(driver, 10).until(
            lambda d: expected
            in d.find_element(By.CSS_SELECTOR, '[data-testid="total-replacement-cost"]').text
        )
    else:
        pesan_error = WebDriverWait(driver, 10).until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="validation-message"]'))
        ).text
        assert len(pesan_error) > 0
