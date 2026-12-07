"""
========================================================================================
Test Suite Automasi E2E Selenium — PBI 08 (KEL2-73 / KEL2-112 s.d. KEL2-114)
Proyek   : MobilitiQ (Platform Analisis & Transisi Kendaraan Listrik)
PIC      : Ahmad Raihan Arifianza (102042400143)
Halaman  : /kalkulator/komparasi-biaya
Framework: PyTest + Selenium WebDriver

Pemetaan Scenario ID & Case ID (Sinkron 1:1 dengan Excel Template Tim):
- TS.KB.001 (KEL2-112): TC.KB.001.001 .. TC.KB.001.002 — Form Parameter & Kunci Tarif Superadmin
- TS.KB.002 (KEL2-113): TC.KB.002.001 .. TC.KB.002.002 — Perhitungan Real-Time Biaya BBM & EV
- TS.KB.003 (KEL2-114): TC.KB.003.001 .. TC.KB.003.003 — Penghematan & Kejelasan Label Hasil
========================================================================================
"""

import os
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
KOMPARASI_URL = f"{BASE_URL}/kalkulator/komparasi-biaya"


@pytest.fixture
def driver():
    options = webdriver.ChromeOptions()
    if os.getenv("HEADLESS", "0") == "1":
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,1000")

    browser = webdriver.Chrome(options=options)
    browser.set_window_size(1440, 1000)
    yield browser
    browser.quit()


def field(driver, test_id):
    return WebDriverWait(driver, 10).until(
        EC.presence_of_element_located(
            (By.CSS_SELECTOR, f'[data-testid="{test_id}"]')
        )
    )


def enter(driver, test_id, value):
    element = field(driver, test_id)
    driver.execute_script(
        """
        const el = arguments[0];
        const val = arguments[1];
        const setter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype, 'value'
        ).set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        """,
        element,
        str(value),
    )


def calculate(driver):
    btn = field(driver, "calculate-button")
    driver.execute_script("arguments[0].click();", btn)


def visible_text(driver, test_id):
    element = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located(
            (By.CSS_SELECTOR, f'[data-testid="{test_id}"]')
        )
    )
    return element.text


def digits_only(text):
    """Mengubah 'Rp 439.024' menjadi '439024'."""
    return "".join(character for character in text if character.isdigit())


# ============================================================
# TS.KB.001 / KEL2-112 — Form Parameter & Tarif Superadmin Terkunci
# ============================================================

def test_tc_kb_001_001_form_parameter_tampil_dan_tarif_superadmin_terkunci(driver):
    """TC.KB.001.001: Input jarak, efisiensi BBM, konsumsi EV & dropdown jenis BBM tampil; tarif terkunci."""
    driver.get(KOMPARASI_URL)

    for test_id in ["distance-input", "bbm-efficiency-input", "ev-consumption-input", "calculate-button"]:
        assert field(driver, test_id).is_displayed()

    fuel_select = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.ID, "comp-fuel-type"))
    )
    assert fuel_select.is_displayed()

    assert len(driver.find_elements(By.CSS_SELECTOR, '[data-testid="bbm-price-input"]')) == 0
    assert len(driver.find_elements(By.CSS_SELECTOR, '[data-testid="home-tariff-input"]')) == 0

    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "Tarif Superadmin" in body_text
    assert "Harga resmi per liter:" in body_text


@pytest.mark.parametrize(
    "test_id,value",
    [
        ("distance-input", ""),
        ("distance-input", "0"),
        ("bbm-efficiency-input", "0"),
        ("ev-consumption-input", ""),
        ("ev-consumption-input", "-3"),
    ],
)
def test_tc_kb_001_002_form_menolak_parameter_tidak_valid(driver, test_id, value):
    """TC.KB.001.002: Form menolak jarak/efisiensi BBM/konsumsi EV kosong, nol, atau negatif."""
    driver.get(KOMPARASI_URL)

    enter(driver, "distance-input", "60")
    enter(driver, "bbm-efficiency-input", "41")
    enter(driver, "ev-consumption-input", "3.2")

    enter(driver, test_id, value)
    calculate(driver)

    assert visible_text(driver, "validation-message").strip() != ""


# ============================================================
# TS.KB.002 / KEL2-113 — Perhitungan Real-Time Biaya Energi BBM & EV
# ============================================================

def test_tc_kb_002_001_menghitung_biaya_bbm_dan_ev_bulanan_terkalibrasi(driver):
    """TC.KB.002.001: 60 km/hari, 41 km/L, Pertalite Rp10.000/L, EV 3,2 kWh/100km, 85% rumah -> BBM Rp439.024 & EV Rp92.039."""
    driver.get(KOMPARASI_URL)

    Select(driver.find_element(By.ID, "comp-fuel-type")).select_by_value("BBM_PERTALITE_RON90")
    enter(driver, "distance-input", "60")
    enter(driver, "bbm-efficiency-input", "41")
    enter(driver, "ev-consumption-input", "3.2")
    calculate(driver)

    bbm_cost = visible_text(driver, "bbm-monthly-cost")
    ev_cost = visible_text(driver, "ev-monthly-cost")

    assert digits_only(bbm_cost) == "439024"
    assert digits_only(ev_cost) == "92039"


def test_tc_kb_002_002_ganti_jenis_bbm_hanya_mengubah_biaya_bbm(driver):
    """TC.KB.002.002: Mengubah jenis BBM Pertalite -> Pertamax hanya mengubah biaya BBM, biaya EV tetap sama."""
    driver.get(KOMPARASI_URL)

    fuel_select = Select(driver.find_element(By.ID, "comp-fuel-type"))
    fuel_select.select_by_value("BBM_PERTALITE_RON90")
    enter(driver, "distance-input", "60")
    enter(driver, "bbm-efficiency-input", "45")
    enter(driver, "ev-consumption-input", "3.2")
    calculate(driver)

    bbm_before = visible_text(driver, "bbm-monthly-cost")
    ev_before = visible_text(driver, "ev-monthly-cost")

    fuel_select.select_by_value("BBM_PERTAMAX_RON92")
    WebDriverWait(driver, 5).until(
        lambda d: visible_text(d, "bbm-monthly-cost") != bbm_before
    )

    bbm_after = visible_text(driver, "bbm-monthly-cost")
    ev_after = visible_text(driver, "ev-monthly-cost")

    assert bbm_before != bbm_after
    assert ev_before == ev_after


# ============================================================
# TS.KB.003 / KEL2-114 — Penghematan & Kejelasan Label Informasi
# ============================================================

def test_tc_kb_003_001_menampilkan_selisih_dan_persentase_penghematan(driver):
    """TC.KB.003.001: Pada 60 km/hari & 41 km/L, penghematan Rp346.985/bulan (79%)."""
    driver.get(KOMPARASI_URL)

    Select(driver.find_element(By.ID, "comp-fuel-type")).select_by_value("BBM_PERTALITE_RON90")
    enter(driver, "distance-input", "60")
    enter(driver, "bbm-efficiency-input", "41")
    enter(driver, "ev-consumption-input", "3.2")
    calculate(driver)

    savings = visible_text(driver, "monthly-savings")
    percentage = visible_text(driver, "savings-percentage")

    assert digits_only(savings) == "346985"
    assert "79" in percentage


def test_tc_kb_003_002_kejelasan_label_jarak_setara_dan_tabel_rincian(driver):
    """TC.KB.003.002: Label efisiensi BBM, jarak 1.800 km/bulan, judul grafik dinamis & baris 'Biaya energi per km' tampil jelas."""
    driver.get(KOMPARASI_URL)

    enter(driver, "distance-input", "60")
    enter(driver, "bbm-efficiency-input", "41")
    enter(driver, "ev-consumption-input", "3.2")
    calculate(driver)

    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "Efisiensi kendaraan BBM (km/liter)" in body_text
    assert "41 km/liter berarti kendaraan menempuh 41 km dengan 1 liter BBM." in body_text
    assert "43,9 liter untuk menempuh 1.800 km/bulan." in body_text
    assert "57,6 kWh untuk menempuh jarak yang sama: 1.800 km/bulan." in body_text
    assert "Dibandingkan pada jarak 1.800 km/bulan." in body_text
    assert "Total biaya bulanan untuk jarak 1.800 km" in body_text
    assert "Biaya energi per km" in body_text


def test_tc_kb_003_003_hasil_dan_judul_grafik_diperbarui_saat_jarak_diubah(driver):
    """TC.KB.003.003: Mengubah jarak harian 60 km -> 120 km memperbarui biaya BBM, EV, hemat & judul grafik ke 3.600 km."""
    driver.get(KOMPARASI_URL)

    enter(driver, "distance-input", "60")
    enter(driver, "bbm-efficiency-input", "45")
    enter(driver, "ev-consumption-input", "3.2")
    calculate(driver)

    bbm_before = visible_text(driver, "bbm-monthly-cost")
    ev_before = visible_text(driver, "ev-monthly-cost")
    savings_before = visible_text(driver, "monthly-savings")

    enter(driver, "distance-input", "120")
    calculate(driver)
    WebDriverWait(driver, 5).until(
        lambda d: visible_text(d, "bbm-monthly-cost") != bbm_before
    )

    assert visible_text(driver, "bbm-monthly-cost") != bbm_before
    assert visible_text(driver, "ev-monthly-cost") != ev_before
    assert visible_text(driver, "monthly-savings") != savings_before
    assert "Total biaya bulanan untuk jarak 3.600 km" in driver.find_element(By.TAG_NAME, "body").text
