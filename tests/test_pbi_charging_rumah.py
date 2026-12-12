"""
========================================================================================
Test Suite Automasi E2E Selenium — PBI 19 (KEL2-169 s.d. KEL2-173)
Proyek   : MobilitiQ (Platform Analisis & Transisi Kendaraan Listrik)
PIC      : Ahmad Raihan Arifianza (102042400143)
Halaman  : /kalkulator/charging-rumah
Framework: PyTest + Selenium WebDriver

Pemetaan Scenario ID & Case ID (Sinkron 1:1 dengan Excel Template Tim):
- TS.CR.001 (KEL2-169): TC.CR.001.001 .. TC.CR.001.004 — Form Input & Validasi
- TS.CR.002 (KEL2-170): TC.CR.002.001 .. TC.CR.002.003 — Estimasi Waktu Charging
- TS.CR.003 (KEL2-171): TC.CR.003.001 .. TC.CR.003.002 — Evaluasi Kecukupan Daya
- TS.CR.004 (KEL2-172): TC.CR.004.001 .. TC.CR.004.003 — Status Kelayakan Charging
- TS.CR.005 (KEL2-173): TC.CR.005.001 .. TC.CR.005.003 — Peringatan Potensi Overload
========================================================================================
"""

import os
import time
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
CHARGING_RUMAH_URL = f"{BASE_URL}/kalkulator/charging-rumah"
# ponytail: auto slow-mo + full screen + 80% zoom on visible browser; instant in HEADLESS=1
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
    el = WebDriverWait(driver, 10).until(
        EC.presence_of_element_located(
            (By.CSS_SELECTOR, f'[data-testid="{test_id}"]')
        )
    )
    if PAGE_ZOOM != "1":
        driver.execute_script(
            "if (document.documentElement.style.zoom !== arguments[0]) document.documentElement.style.zoom = arguments[0];",
            PAGE_ZOOM,
        )
    return el


def set_input(driver, test_id, value):
    # ponytail: native value setter + input/change events keep React state deterministic in Selenium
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
    pause(0.5)


def select_by_value(driver, test_id, value):
    Select(field(driver, test_id)).select_by_value(str(value))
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


def digits_only(text):
    return "".join(ch for ch in text if ch.isdigit())


def fill_charging_form(
    driver,
    home_power="2200",
    charger_power="0.84",
    energy_needed="2.7",
    household_load="0",
):
    set_input(driver, "home-power-input", home_power)
    set_input(driver, "charger-power-input", charger_power)
    set_input(driver, "energy-needed-input", energy_needed)
    set_input(driver, "household-load-input", household_load)
    calculate(driver)


# ======================================================================================
# TS.CR.001 / KEL2-169 — Membuat Form Input Daya Rumah dan Kebutuhan Charging
# ======================================================================================

def test_tc_cr_001_001_form_input_kelayakan_charging_tampil_lengkap(driver):
    """TC.CR.001.001: Seluruh komponen form input daya rumah, EV, charger, energi & tombol hitung tampil."""
    driver.get(CHARGING_RUMAH_URL)

    required_fields = [
        "home-power-select",
        "home-power-input",
        "ev-model-select",
        "charger-power-input",
        "energy-needed-input",
        "household-load-input",
        "calculate-button",
    ]
    for test_id in required_fields:
        assert field(driver, test_id).is_displayed(), f"Elemen {test_id} tidak tampil"


def test_tc_cr_001_002_pilih_preset_golongan_daya_pln_sinkron_input(driver):
    """TC.CR.001.002: Memilih preset golongan daya PLN (3.500 VA) menyinkronkan input manual daya rumah."""
    driver.get(CHARGING_RUMAH_URL)

    select_by_value(driver, "home-power-select", "3500")
    WebDriverWait(driver, 5).until(
        lambda d: field(d, "home-power-input").get_attribute("value") == "3500"
    )
    assert field(driver, "home-power-input").get_attribute("value") == "3500"


def test_tc_cr_001_003_pilih_unit_ev_otomatis_mengisi_charger_dan_energi(driver):
    """TC.CR.001.003: Memilih unit EV (Wuling Air ev) otomatis mengisi daya charger 6.6 kW & baterai 26.7 kWh."""
    driver.get(CHARGING_RUMAH_URL)

    select_by_value(driver, "ev-model-select", "ev-wuling-air-ev")
    WebDriverWait(driver, 5).until(
        lambda d: field(d, "charger-power-input").get_attribute("value") == "6.6"
    )
    assert field(driver, "charger-power-input").get_attribute("value") == "6.6"
    assert field(driver, "energy-needed-input").get_attribute("value") == "26.7"


@pytest.mark.parametrize(
    "home_power,charger_power,energy_needed,household_load",
    [
        ("", "0.84", "2.7", "0"),
        ("0", "0.84", "2.7", "0"),
        ("-900", "0.84", "2.7", "0"),
        ("2200", "", "2.7", "0"),
        ("2200", "0", "2.7", "0"),
        ("2200", "-1.5", "2.7", "0"),
        ("2200", "0.84", "", "0"),
        ("2200", "0.84", "0", "0"),
        ("2200", "0.84", "-5", "0"),
        ("2200", "0.84", "2.7", "-50"),
    ],
)
def test_tc_cr_001_004_validasi_menolak_input_tidak_valid(
    driver, home_power, charger_power, energy_needed, household_load
):
    """TC.CR.001.004: Sistem menolak seluruh input kosong/nol/negatif dan menampilkan pesan validasi."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power, charger_power, energy_needed, household_load)
    msg = visible_text(driver, "validation-message")
    assert msg.strip() != ""


# ======================================================================================
# TS.CR.002 / KEL2-170 — Mengimplementasikan Perhitungan Estimasi Waktu Charging
# ======================================================================================

def test_tc_cr_002_001_menghitung_estimasi_waktu_charging_dan_biaya(driver):
    """TC.CR.002.001: 2.7 kWh / 0.84 kW = 3,21 jam (3 jam 13 menit) & biaya sekali cas Rp 3.901."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="0.84", energy_needed="2.7", household_load="0")
    time_text = visible_text(driver, "charging-time-result")
    cost_text = visible_text(driver, "charging-cost-result")

    assert "3 jam 13 menit" in time_text
    assert "3,21 jam" in time_text or "3.21 jam" in time_text
    assert "3.901" in cost_text or digits_only(cost_text) == "3901"


def test_tc_cr_002_002_normalisasi_daya_charger_satuan_watt(driver):
    """TC.CR.002.002: Input daya charger dalam Watt (2200 W = 2,2 kW) untuk 11 kWh menghasilkan tepat 5 jam."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="3500", charger_power="2200", energy_needed="11", household_load="0")
    time_text = visible_text(driver, "charging-time-result")

    assert "5 jam" in time_text
    assert "5,00 jam" in time_text or "5.00 jam" in time_text


def test_tc_cr_002_003_estimasi_waktu_diperbarui_saat_energi_diubah(driver):
    """TC.CR.002.003: Mengubah kebutuhan energi 10 kWh -> 20 kWh pada charger 2 kW memperbarui waktu 5 jam -> 10 jam."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="3500", charger_power="2", energy_needed="10", household_load="0")
    first_time = visible_text(driver, "charging-time-result")
    assert "5 jam" in first_time

    set_input(driver, "energy-needed-input", "20")
    calculate(driver)
    WebDriverWait(driver, 5).until(
        lambda d: visible_text(d, "charging-time-result") != first_time
    )
    second_time = visible_text(driver, "charging-time-result")
    assert "10 jam" in second_time


# ======================================================================================
# TS.CR.003 / KEL2-171 — Mengevaluasi Kecukupan Daya Rumah untuk Charging EV
# ======================================================================================

def test_tc_cr_003_001_evaluasi_total_beban_dan_sisa_kapasitas_daya(driver):
    """TC.CR.003.001: Charger 840 W + beban rumah 300 W = 1.140 W dari 2.200 VA -> sisa kapasitas 1.060 VA."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="0.84", energy_needed="2.7", household_load="300")
    eval_text = visible_text(driver, "power-evaluation-result")

    assert "1.140 W" in eval_text
    assert "2.200 VA" in eval_text
    assert "1.060 VA" in eval_text


def test_tc_cr_003_002_evaluasi_kekurangan_daya_saat_beban_melebihi_kapasitas(driver):
    """TC.CR.003.002: Charger 6.600 W pada meteran 1.300 VA -> kekurangan daya -5.300 VA."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="1300", charger_power="6.6", energy_needed="26.7", household_load="0")
    eval_text = visible_text(driver, "power-evaluation-result")

    assert "6.600 W" in eval_text
    assert "1.300 VA" in eval_text
    assert "-5.300 VA" in eval_text


# ======================================================================================
# TS.CR.004 / KEL2-172 — Menampilkan Status Kelayakan Charging di Rumah
# ======================================================================================

def test_tc_cr_004_001_status_cukup_aman_pada_batas_maksimal_80_persen(driver):
    """TC.CR.004.001: Beban tepat 1.760 W / 2.200 VA (80,0%) berstatus CUKUP & AMAN."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="1.76", energy_needed="10", household_load="0")
    badge = visible_text(driver, "feasibility-badge")
    status_card = visible_text(driver, "feasibility-status")

    assert "CUKUP & AMAN" in badge
    assert "Daya Rumah Cukup" in status_card


def test_tc_cr_004_002_status_cukup_rawan_di_antara_80_dan_100_persen(driver):
    """TC.CR.004.002: Beban 2.000 W / 2.200 VA (90,9%) berstatus CUKUP (RAWAN)."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="2", energy_needed="10", household_load="0")
    badge = visible_text(driver, "feasibility-badge")
    status_card = visible_text(driver, "feasibility-status")

    assert "CUKUP (RAWAN)" in badge
    assert "Cukup (Mepet Batas)" in status_card


def test_tc_cr_004_003_status_tidak_cukup_melebihi_100_persen(driver):
    """TC.CR.004.003: Beban 6.600 W / 1.300 VA (507,7%) berstatus TIDAK CUKUP."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="1300", charger_power="6.6", energy_needed="26.7", household_load="0")
    badge = visible_text(driver, "feasibility-badge")
    status_card = visible_text(driver, "feasibility-status")

    assert "TIDAK CUKUP" in badge
    assert "Daya Tidak Cukup" in status_card


# ======================================================================================
# TS.CR.005 / KEL2-173 — Menampilkan Peringatan Potensi Overload
# ======================================================================================

def test_tc_cr_005_001_kondisi_aman_tidak_menampilkan_peringatan_overload(driver):
    """TC.CR.005.001: Kondisi aman (840 W / 2.200 VA = 38,2%) menampilkan safe-status-notice tanpa overload-warning."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="0.84", energy_needed="2.7", household_load="0")
    safe_text = visible_text(driver, "safe-status-notice")

    assert "Aman dari Potensi Overload" in safe_text
    assert len(driver.find_elements(By.CSS_SELECTOR, '[data-testid="overload-warning"]')) == 0


def test_tc_cr_005_002_peringatan_potensi_overload_muncul_saat_melewati_80_persen(driver):
    """TC.CR.005.002: Beban 1.900 W pada 2.200 VA (86,4%) memunculkan peringatan potensi overload & rekomendasi 3.500 VA."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="1.3", energy_needed="10", household_load="600")
    warning_text = visible_text(driver, "overload-warning")

    assert "Peringatan Potensi Overload" in warning_text
    assert "80%" in warning_text
    assert "3.500 VA" in warning_text


def test_tc_cr_005_003_peringatan_overload_kritis_dan_rekomendasi_pln_saat_defisit(driver):
    """TC.CR.005.003: Charger 7 kW pada rumah 2.200 VA memunculkan peringatan overload MCB trip, defisit 4.800 VA & rekomendasi 11.000 VA."""
    driver.get(CHARGING_RUMAH_URL)

    fill_charging_form(driver, home_power="2200", charger_power="7", energy_needed="37.9", household_load="0")
    warning_text = visible_text(driver, "overload-warning")

    assert "Peringatan Overload" in warning_text
    assert "4.800 VA" in warning_text
    assert "11.000 VA" in warning_text
