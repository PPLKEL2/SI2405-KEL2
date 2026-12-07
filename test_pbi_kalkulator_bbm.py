import os
import re
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
BBM_URL = f"{BASE_URL}/kalkulator/bbm"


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


def digits_only(text: str) -> int:
    digits = re.sub(r"[^\d]", "", text)
    return int(digits) if digits else 0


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


def wait_for_default_bbm_loaded(driver) -> None:
    driver.get(BBM_URL)
    WebDriverWait(driver, 10).until(
        lambda d: len(
            d.find_elements(
                By.CSS_SELECTOR,
                '[data-testid="fuel-preset-select"] option',
            )
        )
        > 0
    )
    WebDriverWait(driver, 10).until(
        lambda d: len(
            d.find_elements(
                By.CSS_SELECTOR,
                '[data-testid="fuel-type-select"] option',
            )
        )
        > 0
    )
    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "fuel-monthly-cost") == "Rp 400.000"
        and visible_text(d, "fuel-maintenance-monthly") == "Rp 186.667"
    )


# ============================================================
# TC.BBM.001.001 — Default Preset Motor (Honda Vario 125)
# ============================================================
def test_tc_bbm_001_001_default_preset_motor_vario_125(driver):
    wait_for_default_bbm_loaded(driver)

    vehicle_select = Select(by_testid(driver, "fuel-preset-select"))
    fuel_select = Select(by_testid(driver, "fuel-type-select"))

    assert "Honda Vario 125" in vehicle_select.first_selected_option.text
    assert by_testid(driver, "fuel-kml-input").get_attribute("value") == "45"
    assert "Pertalite (RON 90)" in fuel_select.first_selected_option.text
    assert "Rp 10.000" in visible_text(driver, "fuel-official-price")
    assert by_testid(driver, "fuel-distance-input").get_attribute("value") == "60"

    assert visible_text(driver, "fuel-monthly-cost") == "Rp 400.000"
    assert visible_text(driver, "fuel-monthly-liters") == "40,0 liter"
    assert visible_text(driver, "fuel-daily-cost") == "Rp 13.333"
    assert visible_text(driver, "fuel-annual-cost") == "Rp 4.866.667"
    assert visible_text(driver, "fuel-maintenance-monthly") == "Rp 186.667"
    assert visible_text(driver, "fuel-grand-total-monthly") == "Rp 586.667"
    assert "Rp 7.106.667" in visible_text(driver, "fuel-grand-total-annual")


# ============================================================
# TC.BBM.001.002 — Perubahan Dropdown Preset Kendaraan BBM
# ============================================================
def test_tc_bbm_001_002_change_vehicle_preset_dropdown(driver):
    wait_for_default_bbm_loaded(driver)

    initial_bbm = digits_only(visible_text(driver, "fuel-monthly-cost"))
    initial_maint = digits_only(visible_text(driver, "fuel-maintenance-monthly"))

    select_el = by_testid(driver, "fuel-preset-select")
    select = Select(select_el)
    avanza_option = next(
        opt for opt in select.options if "Toyota Avanza" in opt.text
    )
    select.select_by_value(avanza_option.get_attribute("value"))
    by_testid(driver, "fuel-calc-submit").click()

    WebDriverWait(driver, 10).until(
        lambda d: digits_only(visible_text(d, "fuel-monthly-cost")) != initial_bbm
        and digits_only(visible_text(d, "fuel-maintenance-monthly")) != initial_maint
    )

    updated_bbm = digits_only(visible_text(driver, "fuel-monthly-cost"))
    updated_maint = digits_only(visible_text(driver, "fuel-maintenance-monthly"))

    assert by_testid(driver, "fuel-kml-input").get_attribute("value") == "13.5"
    assert updated_bbm == 1333333
    assert updated_maint == 852083


# ============================================================
# TC.BBM.002.001 — Perubahan Konsumsi BBM ke 12 km/l
# ============================================================
def test_tc_bbm_002_001_change_fuel_consumption_12_kml(driver):
    wait_for_default_bbm_loaded(driver)

    kml_input = by_testid(driver, "fuel-kml-input")
    set_react_input_value(driver, kml_input, "12")
    by_testid(driver, "fuel-calc-submit").click()

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "fuel-monthly-cost") == "Rp 1.500.000"
    )

    assert visible_text(driver, "fuel-monthly-liters") == "150,0 liter"
    assert visible_text(driver, "fuel-daily-cost") == "Rp 50.000"
    assert visible_text(driver, "fuel-annual-cost") == "Rp 18.250.000"


# ============================================================
# TC.BBM.002.002 — Perubahan Jenis BBM (Tarif Superadmin)
# ============================================================
def test_tc_bbm_002_002_change_fuel_type_superadmin_tariff(driver):
    wait_for_default_bbm_loaded(driver)

    initial_price = digits_only(visible_text(driver, "fuel-official-price"))
    initial_bbm = digits_only(visible_text(driver, "fuel-monthly-cost"))

    fuel_select_el = by_testid(driver, "fuel-type-select")
    fuel_select = Select(fuel_select_el)
    pertamax_option = next(
        opt for opt in fuel_select.options if "Pertamax (RON 92)" in opt.text
    )
    fuel_select.select_by_value(pertamax_option.get_attribute("value"))
    by_testid(driver, "fuel-calc-submit").click()

    WebDriverWait(driver, 10).until(
        lambda d: digits_only(visible_text(d, "fuel-official-price")) != initial_price
        and digits_only(visible_text(d, "fuel-monthly-cost")) != initial_bbm
    )

    updated_price = digits_only(visible_text(driver, "fuel-official-price"))
    updated_bbm = digits_only(visible_text(driver, "fuel-monthly-cost"))

    assert updated_price == 12950
    assert updated_bbm == 518000


# ============================================================
# TC.BBM.002.003 — Perubahan Jarak Per Hari (30 km dan 90 km)
# ============================================================
def test_tc_bbm_002_003_change_daily_distance_30_and_90_km(driver):
    wait_for_default_bbm_loaded(driver)

    distance_input = by_testid(driver, "fuel-distance-input")
    submit_btn = by_testid(driver, "fuel-calc-submit")

    set_react_input_value(driver, distance_input, "30")
    submit_btn.click()

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "fuel-monthly-cost") == "Rp 200.000"
    )
    assert visible_text(driver, "fuel-monthly-liters") == "20,0 liter"

    set_react_input_value(driver, distance_input, "90")
    submit_btn.click()

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "fuel-monthly-cost") == "Rp 600.000"
    )
    assert visible_text(driver, "fuel-monthly-liters") == "60,0 liter"


# ============================================================
# TC.BBM.003.001 — Input Tidak Valid (0 / Negatif) Tidak NaN/Infinity
# ============================================================
def test_tc_bbm_003_001_invalid_zero_or_negative_input_safety(driver):
    wait_for_default_bbm_loaded(driver)

    for invalid_kml in ("0", "-5"):
        kml_input = by_testid(driver, "fuel-kml-input")
        set_react_input_value(driver, kml_input, invalid_kml)
        by_testid(driver, "fuel-calc-submit").click()

        WebDriverWait(driver, 10).until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="fuel-error-banner"]'))
        )
        assert "Konsumsi BBM" in visible_text(driver, "fuel-kml-error")

        body_text = driver.find_element(By.TAG_NAME, "body").text
        assert "NaN" not in body_text
        assert "Infinity" not in body_text


# ============================================================
# TC.BBM.003.002 — Rincian Perawatan Bulanan, Tahunan & Tautan EV
# ============================================================
def test_tc_bbm_003_002_verify_monthly_maintenance_and_annual_breakdown(driver):
    wait_for_default_bbm_loaded(driver)

    monthly_text = visible_text(driver, "fuel-monthly-breakdown")
    for expected in [
        "Ganti oli & filter",
        "Rp 52.500",
        "Servis berkala",
        "Rp 60.000",
        "Ban & rem",
        "Rp 45.000",
        "Pajak STNK",
        "Rp 29.167",
    ]:
        assert expected in monthly_text

    annual_text = visible_text(driver, "fuel-annual-composition")
    for expected in [
        "BBM",
        "Rp 4.866.667",
        "Ganti oli",
        "Rp 630.000",
        "Servis berkala",
        "Rp 720.000",
        "Ban & rem",
        "Rp 540.000",
        "Pajak STNK",
        "Rp 350.000",
    ]:
        assert expected in annual_text

    compare_link = by_testid(driver, "fuel-compare-ev-link")
    assert compare_link.is_displayed()
    assert "Bandingkan vs EV" in compare_link.text
    assert compare_link.get_attribute("href").endswith("/kalkulator/perawatan")
