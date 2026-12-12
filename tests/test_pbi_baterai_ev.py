"""
========================================================================================
Test Suite Automasi E2E Selenium — PBI 20 (KEL2-174 s.d. KEL2-178)
Proyek   : MobilitiQ (Platform Analisis & Transisi Kendaraan Listrik)
PIC      : Ahmad Raihan Arifianza (102042400143)
Halaman  : /kalkulator/baterai-ev
Framework: PyTest + Selenium WebDriver

Pemetaan Scenario ID & Case ID (Sinkron 1:1 dengan Excel Template Tim):
- TS.BE.001 (KEL2-174): TC.BE.001.001 .. TC.BE.001.003 — Form Input Jarak & Pemilihan EV
- TS.BE.002 (KEL2-175): TC.BE.002.001 .. TC.BE.002.003 — Data Kapasitas Baterai & Konsumsi EV
- TS.BE.003 (KEL2-176): TC.BE.003.001 .. TC.BE.003.002 — Perhitungan Kebutuhan Energi Perjalanan
- TS.BE.004 (KEL2-177): TC.BE.004.001 .. TC.BE.004.003 — Estimasi Sisa Kapasitas & Jarak Tempuh
- TS.BE.005 (KEL2-178): TC.BE.005.001 .. TC.BE.005.003 — Status Kecukupan Baterai & Kasus Batas
========================================================================================
"""

import json
import os
import time
import urllib.error
import urllib.request
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:4000/api/v1")
BATERAI_EV_URL = f"{BASE_URL}/kalkulator/baterai-ev"
# ponytail: auto slow-mo on visible browser for demo recording; instant in HEADLESS=1
SLOW_MO = float(os.getenv("SLOW_MO", "0" if os.getenv("HEADLESS", "0") == "1" else "2.5"))
PAGE_ZOOM = os.getenv("PAGE_ZOOM", "1" if os.getenv("HEADLESS", "0") == "1" else "0.8")


def pause(multiplier=1.0):
    if SLOW_MO > 0:
        time.sleep(SLOW_MO * multiplier)


@pytest.fixture
def driver():
    options = webdriver.ChromeOptions()
    headless = os.getenv("HEADLESS", "0") == "1"
    if headless:
        options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,1000")
    else:
        options.add_argument("--start-maximized")

    browser = webdriver.Chrome(options=options)
    if headless:
        browser.set_window_size(1440, 1000)
    elif os.getenv("FULLSCREEN", "0") == "1":
        browser.fullscreen_window()
    else:
        browser.maximize_window()
    yield browser
    pause(1.5)
    browser.quit()


def field(driver, test_id):
    return WebDriverWait(driver, 10).until(
        EC.presence_of_element_located(
            (By.CSS_SELECTOR, f'[data-testid="{test_id}"]')
        )
    )


def wait_catalog_ready(driver):
    if PAGE_ZOOM != "1":
        driver.execute_script("document.documentElement.style.zoom = arguments[0];", PAGE_ZOOM)
    WebDriverWait(driver, 10).until(
        lambda d: len(
            Select(field(d, "ev-model-select")).options
        )
        > 0
        and Select(field(d, "ev-model-select")).first_selected_option.get_attribute("value")
        != ""
    )
    pause(0.8)


def select_ev(driver, ev_id):
    wait_catalog_ready(driver)
    Select(field(driver, "ev-model-select")).select_by_value(ev_id)
    pause()


def set_distance(driver, value):
    # ponytail: native value setter + input/change events keep React state deterministic in Selenium
    element = field(driver, "trip-distance-input")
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
    pause()


def calculate(driver):
    btn = field(driver, "calculate-button")
    driver.execute_script("arguments[0].click();", btn)
    pause()


def visible_text(driver, test_id):
    element = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located(
            (By.CSS_SELECTOR, f'[data-testid="{test_id}"]')
        )
    )
    return element.text


def wait_text_contains(driver, test_id, expected_substring):
    WebDriverWait(driver, 10).until(
        lambda d: expected_substring in visible_text(d, test_id)
    )
    return visible_text(driver, test_id)


def post_battery_api(payload):
    req = urllib.request.Request(
        f"{API_BASE_URL}/calculations/battery-feasibility",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


# ======================================================================================
# TS.BE.001 / KEL2-174 — Form Input Jarak Perjalanan dan Pemilihan EV
# ======================================================================================

def test_tc_be_001_001_form_input_dan_asumsi_tampil_tanpa_login(driver):
    """TC.BE.001.001: Form pilihan EV, input jarak, tombol hitung & banner asumsi baterai penuh tampil tanpa login."""
    driver.get(BATERAI_EV_URL)
    wait_catalog_ready(driver)

    for test_id in [
        "assumption-banner",
        "ev-model-select",
        "trip-distance-slider",
        "trip-distance-input",
        "calculate-button",
    ]:
        assert field(driver, test_id).is_displayed(), f"Elemen {test_id} tidak tampil"

    assumption_text = visible_text(driver, "assumption-banner").lower()
    assert "baterai penuh" in assumption_text
    assert "estimasi" in assumption_text


def test_tc_be_001_002_dropdown_ev_memuat_unit_aktif_dari_katalog_backend(driver):
    """TC.BE.001.002: Dropdown ev-model-select memuat unit EV aktif langsung dari GET /api/v1/ev-models?activeOnly=true."""
    with urllib.request.urlopen(f"{API_BASE_URL}/ev-models?activeOnly=true", timeout=10) as resp:
        catalog_ids = [item["id"] for item in json.loads(resp.read().decode("utf-8"))["data"]]

    driver.get(BATERAI_EV_URL)
    wait_catalog_ready(driver)

    option_values = [
        opt.get_attribute("value") for opt in Select(field(driver, "ev-model-select")).options
    ]
    assert len(option_values) == len(catalog_ids)
    assert set(option_values) == set(catalog_ids)


@pytest.mark.parametrize("invalid_distance", ["", "0", "-25", "5001"])
def test_tc_be_001_003_validasi_menolak_jarak_tidak_valid_dan_sembunyikan_hasil(
    driver, invalid_distance
):
    """TC.BE.001.003: Input jarak kosong, 0, negatif, atau > 5.000 km menampilkan validation-message dan menyembunyikan hasil."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")

    set_distance(driver, invalid_distance)
    calculate(driver)

    assert visible_text(driver, "validation-message").strip() != ""
    assert field(driver, "empty-result-state").is_displayed()
    assert len(driver.find_elements(By.CSS_SELECTOR, '[data-testid="battery-sufficiency-status"]')) == 0


# ======================================================================================
# TS.BE.002 / KEL2-175 — Mengambil Data Kapasitas Baterai dan Konsumsi EV
# ======================================================================================

def test_tc_be_002_001_mengambil_spesifikasi_baterai_dan_konsumsi_gesits(driver):
    """TC.BE.002.001: Memilih Gesits G1 DLX menampilkan kapasitas baterai 2,88 kWh & konsumsi 3,0 kWh/100 km dari katalog."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")

    assert "2,88 kWh" in wait_text_contains(driver, "ev-battery-spec", "2,88")
    assert "3,0 kWh/100 km" in wait_text_contains(driver, "ev-consumption-spec", "3,0")


def test_tc_be_002_002_mengganti_ev_memperbarui_spesifikasi_otomatis(driver):
    """TC.BE.002.002: Mengganti pilihan EV ke Wuling BinguoEV 410 km memperbarui spesifikasi ke 37,90 kWh & 11,4 kWh/100 km."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    wait_text_contains(driver, "ev-battery-spec", "2,88")

    select_ev(driver, "ev-wuling-binguo")
    assert "37,90 kWh" in wait_text_contains(driver, "ev-battery-spec", "37,90")
    assert "11,4 kWh/100 km" in wait_text_contains(driver, "ev-consumption-spec", "11,4")


def test_tc_be_002_003_api_menolak_kendaraan_tidak_ditemukan_atau_kosong():
    """TC.BE.002.003: Endpoint POST /calculations/battery-feasibility menolak ID EV kosong (400) dan tidak ditemukan (404)."""
    status_empty, body_empty = post_battery_api({"evModelId": "", "tripDistanceKm": 50})
    assert status_empty == 400
    assert body_empty["success"] is False

    status_missing, body_missing = post_battery_api(
        {"evModelId": "ev-tidak-terdaftar", "tripDistanceKm": 50}
    )
    assert status_missing == 404
    assert body_missing["success"] is False


# ======================================================================================
# TS.BE.003 / KEL2-176 — Menghitung Kebutuhan Energi Perjalanan
# ======================================================================================

def test_tc_be_003_001_menghitung_kebutuhan_energi_sesuai_rumus(driver):
    """TC.BE.003.001: Gesits G1 DLX (3,0 kWh/100 km) pada 50 km membutuhkan 50 * 3,0 / 100 = 1,50 kWh."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "50")
    calculate(driver)

    energy_text = wait_text_contains(driver, "energy-needed-result", "1,50 kWh")
    assert "1,50 kWh" in energy_text


def test_tc_be_003_002_kebutuhan_energi_diperbarui_saat_jarak_diubah(driver):
    """TC.BE.003.002: Mengubah jarak 50 km -> 80 km pada Gesits G1 DLX memperbarui energi 1,50 kWh -> 2,40 kWh."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "50")
    calculate(driver)
    wait_text_contains(driver, "energy-needed-result", "1,50 kWh")

    set_distance(driver, "80")
    calculate(driver)
    energy_after = wait_text_contains(driver, "energy-needed-result", "2,40 kWh")
    assert "2,40 kWh" in energy_after


# ======================================================================================
# TS.BE.004 / KEL2-177 — Menghitung Estimasi Sisa Kapasitas dan Jarak Tempuh
# ======================================================================================

def test_tc_be_004_001_estimasi_sisa_kapasitas_dan_jarak_tempuh_motor(driver):
    """TC.BE.004.001: Gesits G1 DLX 50 km -> sisa 1,38 kWh (47,9%), estimasi jarak maks 96,0 km & sisa 46,0 km."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "50")
    calculate(driver)

    rem_text = wait_text_contains(driver, "remaining-capacity-result", "1,38 kWh")
    range_text = wait_text_contains(driver, "estimated-range-result", "96,0 km")

    assert "47,9%" in rem_text
    assert "46,0 km" in range_text


def test_tc_be_004_002_estimasi_sisa_kapasitas_dan_jarak_tempuh_mobil(driver):
    """TC.BE.004.002: Wuling Air ev (26,7 kWh, 9,2 kWh/100km) 100 km -> butuh 9,20 kWh, sisa 17,50 kWh (65,5%), maks 290,2 km, sisa 190,2 km."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-wuling-air-ev")
    set_distance(driver, "100")
    calculate(driver)

    energy_text = wait_text_contains(driver, "energy-needed-result", "9,20 kWh")
    rem_text = wait_text_contains(driver, "remaining-capacity-result", "17,50 kWh")
    range_text = wait_text_contains(driver, "estimated-range-result", "290,2 km")

    assert "9,20 kWh" in energy_text
    assert "65,5%" in rem_text
    assert "190,2 km" in range_text


def test_tc_be_004_003_kekurangan_kapasitas_dan_jarak_saat_melebihi_baterai(driver):
    """TC.BE.004.003: Gesits G1 DLX 120 km (butuh 3,60 kWh > 2,88 kWh) -> sisa 0,00 kWh, kurang 0,72 kWh & kurang 24,0 km."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "120")
    calculate(driver)

    rem_text = wait_text_contains(driver, "remaining-capacity-result", "0,72 kWh")
    range_text = wait_text_contains(driver, "estimated-range-result", "24,0 km")

    assert "0,00 kWh" in rem_text
    assert "24,0 km" in range_text


# ======================================================================================
# TS.BE.005 / KEL2-178 — Menampilkan Status Kecukupan Baterai & Kasus Batas
# ======================================================================================

def test_tc_be_005_001_status_cukup_pada_kondisi_normal(driver):
    """TC.BE.005.001: Gesits G1 DLX pada jarak 50 km menampilkan status 'Cukup'."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "50")
    calculate(driver)

    badge = wait_text_contains(driver, "battery-status-badge", "Cukup")
    assert badge.strip() == "Cukup"


def test_tc_be_005_002_boundary_tepat_sama_dengan_kapasitas_berstatus_cukup(driver):
    """TC.BE.005.002 (Boundary ==): Gesits G1 DLX 96 km -> kebutuhan 2,88 kWh == 2,88 kWh -> status 'Cukup', sisa 0,00 kWh."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "96")
    calculate(driver)

    badge = wait_text_contains(driver, "battery-status-badge", "Cukup")
    rem_text = wait_text_contains(driver, "remaining-capacity-result", "0,00 kWh")
    range_text = wait_text_contains(driver, "estimated-range-result", "0,0 km")

    assert badge.strip() == "Cukup"
    assert "0,0%" in rem_text
    assert "0,0 km" in range_text


def test_tc_be_005_003_boundary_sedikit_melebihi_kapasitas_berstatus_tidak_cukup(driver):
    """TC.BE.005.003 (Boundary >): Gesits G1 DLX 96,1 km -> kebutuhan 2,883 kWh > 2,88 kWh -> status 'Tidak cukup', kurang 0,003 kWh & 0,1 km."""
    driver.get(BATERAI_EV_URL)
    select_ev(driver, "ev-gesits-g1")
    set_distance(driver, "96.1")
    calculate(driver)

    badge = wait_text_contains(driver, "battery-status-badge", "Tidak cukup")
    rem_text = wait_text_contains(driver, "remaining-capacity-result", "0,003 kWh")
    range_text = wait_text_contains(driver, "estimated-range-result", "0,1 km")

    assert badge.strip() == "Tidak cukup"
    assert "0,003 kWh" in rem_text
    assert "0,1 km" in range_text
