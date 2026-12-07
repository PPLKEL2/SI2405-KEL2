import os
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
EMISI_URL = f"{BASE_URL}/kalkulator/emisi"


@pytest.fixture
def driver():
    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,1000")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")

    browser = webdriver.Chrome(options=options)
    yield browser
    browser.quit()


def by_testid(driver, test_id: str):
    return WebDriverWait(driver, 10).until(
        EC.presence_of_element_located((By.CSS_SELECTOR, f'[data-testid="{test_id}"]'))
    )


def visible_text(driver, test_id: str) -> str:
    el = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, f'[data-testid="{test_id}"]'))
    )
    return el.text.strip()


def set_react_input_value(driver, element, value: str) -> None:
    driver.execute_script(
        """
        const el = arguments[0];
        const val = String(arguments[1]);
        const setter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            'value'
        ).set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        """,
        element,
        value,
    )


def wait_for_emisi_page_ready(driver) -> None:
    driver.get(EMISI_URL)
    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="emission-form"]'))
    )
    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="emission-result-section"]'))
    )


# ============================================================
# TC.EMI.001.001 — Kelengkapan Form Input & Sumber Faktor Emisi (KEL2-139, KEL2-140)
# ============================================================
def test_tc_emi_001_001_form_input_dan_kelengkapan_kontrol(driver):
    wait_for_emisi_page_ready(driver)

    required_testids = [
        "ev-unit-select",
        "fuel-type-select",
        "fuel-factor-inline",
        "fuel-source-inline",
        "efficiency-input",
        "efficiency-preset-motor",
        "efficiency-preset-mobil-standar",
        "efficiency-preset-suv",
        "distance-input",
        "distance-chip-30",
        "distance-chip-60",
        "distance-chip-100",
        "solar-rooftop-toggle",
        "calculate-emission-button",
        "load-sample-button",
        "reset-button",
    ]
    for test_id in required_testids:
        assert by_testid(driver, test_id).is_displayed()

    assert "2,28 kg CO₂e per liter" in visible_text(driver, "fuel-factor-inline")
    assert "Kementerian ESDM / IPCC 2006 Guidelines" in visible_text(driver, "fuel-source-inline")


# ============================================================
# TC.EMI.001.002 — Kalkulasi Default (Pertalite, 60 km/hari, 45 km/L) (KEL2-141, KEL2-142)
# ============================================================
def test_tc_emi_001_002_kalkulasi_default_pertalite_vario(driver):
    wait_for_emisi_page_ready(driver)

    assert by_testid(driver, "distance-input").get_attribute("value") == "60"
    assert by_testid(driver, "efficiency-input").get_attribute("value") == "45"

    assert visible_text(driver, "bbm-daily-emission") == "3,04 kg CO₂e"
    assert visible_text(driver, "bbm-monthly-emission") == "91,20 kg CO₂e"
    assert visible_text(driver, "bbm-yearly-emission") == "1.109,60 kg CO₂e"
    assert visible_text(driver, "bbm-annual-emission") == "1.109,60 kg CO₂e"
    assert "1,11 ton CO₂e/tahun" in visible_text(driver, "bbm-annual-ton")
    assert "kg CO₂e" in visible_text(driver, "emission-chart-card")
    assert "kg CO₂e" in visible_text(driver, "ev-emission-card")


# ============================================================
# TC.EMI.002.001 — Chip Pintas Jarak & Preset Efisiensi Kendaraan (KEL2-139, KEL2-141)
# ============================================================
def test_tc_emi_002_001_quick_chips_jarak_dan_preset_efisiensi(driver):
    wait_for_emisi_page_ready(driver)

    by_testid(driver, "distance-chip-100").click()
    by_testid(driver, "efficiency-preset-mobil-standar").click()

    assert by_testid(driver, "distance-input").get_attribute("value") == "100"
    assert by_testid(driver, "efficiency-input").get_attribute("value") == "12"

    # (100 / 12) * 2.28 = 19.00 kg CO2e/hari; bulanan = 570.00; tahunan = 6935.00
    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "bbm-daily-emission") == "19,00 kg CO₂e"
    )
    assert visible_text(driver, "bbm-monthly-emission") == "570,00 kg CO₂e"
    assert visible_text(driver, "bbm-yearly-emission") == "6.935,00 kg CO₂e"


# ============================================================
# TC.EMI.002.002 — Perubahan Jenis BBM & Transparansi Sumber Faktor Emisi (KEL2-140, KEL2-142)
# ============================================================
def test_tc_emi_002_002_perubahan_jenis_bbm_dan_sumber_faktor_emisi(driver):
    wait_for_emisi_page_ready(driver)

    select = Select(by_testid(driver, "fuel-type-select"))
    select.select_by_value("solar")

    WebDriverWait(driver, 10).until(
        lambda d: "2,68 kg CO₂e per liter" in visible_text(d, "fuel-factor-inline")
    )

    # (60 / 45) * 2.68 = 3.5733... -> 3,57 kg CO2e/hari
    assert visible_text(driver, "bbm-daily-emission") == "3,57 kg CO₂e"
    assert by_testid(driver, "emission-source-info").is_displayed()
    assert "Solar / BioSolar" in visible_text(driver, "source-fuel-name")
    assert "2,68 kg CO₂e / liter" in visible_text(driver, "source-fuel-factor")
    assert "Kementerian ESDM / IPCC 2006 Guidelines" in visible_text(
        driver, "source-fuel-reference"
    )


# ============================================================
# TC.EMI.003.001 — Validasi Input Tidak Valid Menyembunyikan Hasil (KEL2-143)
# ============================================================
@pytest.mark.parametrize(
    "target_testid,invalid_value",
    [
        ("distance-input", ""),
        ("distance-input", "-10"),
        ("efficiency-input", ""),
        ("efficiency-input", "0"),
        ("efficiency-input", "-5"),
    ],
)
def test_tc_emi_003_001_validasi_input_tidak_valid_menyembunyikan_hasil(
    driver, target_testid, invalid_value
):
    wait_for_emisi_page_ready(driver)

    target_el = by_testid(driver, target_testid)
    set_react_input_value(driver, target_el, invalid_value)
    by_testid(driver, "calculate-emission-button").click()

    assert visible_text(driver, "emission-error") != ""
    assert (
        len(
            driver.find_elements(
                By.CSS_SELECTOR, '[data-testid="emission-result-section"]'
            )
        )
        == 0
    )
    assert by_testid(driver, "emission-empty-state").is_displayed()
    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "NaN" not in body_text
    assert "Infinity" not in body_text


# ============================================================
# TC.EMI.003.002 — Boundary Value Jarak Tempuh 0 km (KEL2-141, KEL2-143)
# ============================================================
def test_tc_emi_003_002_boundary_value_jarak_nol(driver):
    wait_for_emisi_page_ready(driver)

    dist_el = by_testid(driver, "distance-input")
    set_react_input_value(driver, dist_el, "0")
    by_testid(driver, "calculate-emission-button").click()

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "bbm-daily-emission") == "0,00 kg CO₂e"
    )
    assert visible_text(driver, "bbm-monthly-emission") == "0,00 kg CO₂e"
    assert visible_text(driver, "bbm-yearly-emission") == "0,00 kg CO₂e"

    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "NaN" not in body_text
    assert "Infinity" not in body_text


# ============================================================
# TC.EMI.003.003 — Tombol Reset & Muat Contoh (KEL2-139, KEL2-142)
# ============================================================
def test_tc_emi_003_003_tombol_reset_dan_muat_contoh(driver):
    wait_for_emisi_page_ready(driver)

    by_testid(driver, "reset-button").click()

    assert by_testid(driver, "distance-input").get_attribute("value") == ""
    assert by_testid(driver, "efficiency-input").get_attribute("value") == ""
    assert (
        len(
            driver.find_elements(
                By.CSS_SELECTOR, '[data-testid="emission-result-section"]'
            )
        )
        == 0
    )
    assert by_testid(driver, "emission-empty-state").is_displayed()
    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "NaN" not in body_text
    assert "Infinity" not in body_text

    by_testid(driver, "load-sample-button").click()

    WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located(
            (By.CSS_SELECTOR, '[data-testid="emission-result-section"]')
        )
    )
    assert by_testid(driver, "distance-input").get_attribute("value") == "60"
    assert by_testid(driver, "efficiency-input").get_attribute("value") == "45"
    assert visible_text(driver, "bbm-daily-emission") == "3,04 kg CO₂e"

