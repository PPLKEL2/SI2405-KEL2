import os
import re
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
PERAWATAN_URL = f"{BASE_URL}/kalkulator/perawatan"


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


def set_react_range_value(driver, element, value: str) -> None:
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


def wait_for_default_vario_loaded(driver) -> None:
    driver.get(PERAWATAN_URL)
    WebDriverWait(driver, 10).until(
        lambda d: len(
            d.find_elements(
                By.CSS_SELECTOR,
                '[data-testid="maintenance-select-vehicle"] option',
            )
        )
        > 0
    )
    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "result-bbm-monthly") == "Rp 201.667"
    )


# ============================================================
# TC.PRW.001.001 — Default Preset Motor (Honda Vario 125)
# ============================================================
def test_tc_prw_001_001_default_preset_motor_vario_125(driver):
    wait_for_default_vario_loaded(driver)

    select = Select(by_testid(driver, "maintenance-select-vehicle"))
    assert "Honda Vario 125" in select.first_selected_option.text
    assert visible_text(driver, "maintenance-distance-value") == "60 km"
    assert visible_text(driver, "maintenance-period-value") == "3 Tahun"

    for check_id in [
        "maintenance-check-oli",
        "maintenance-check-busi",
        "maintenance-check-tuneup",
        "maintenance-check-rem",
        "maintenance-check-pajak",
    ]:
        assert by_testid(driver, check_id).is_selected()

    assert visible_text(driver, "result-bbm-monthly") == "Rp 201.667"
    assert "Rp 2.420.000" in visible_text(driver, "result-bbm-yearly")
    assert visible_text(driver, "result-ev-monthly") == "Rp 60.417"
    assert "Rp 725.000" in visible_text(driver, "result-ev-yearly")
    assert visible_text(driver, "result-savings-monthly") == "Rp 141.250"
    assert "70%" in visible_text(driver, "result-savings-percentage")
    assert visible_text(driver, "result-accumulated-bbm") == "Rp 7.260.000"
    assert visible_text(driver, "result-accumulated-ev") == "Rp 2.175.000"
    assert visible_text(driver, "result-accumulated-savings") == "Rp 5.085.000"


# ============================================================
# TC.PRW.002.001 — Perubahan Dropdown Preset Kendaraan
# ============================================================
def test_tc_prw_002_001_change_vehicle_preset_dropdown(driver):
    wait_for_default_vario_loaded(driver)

    initial_bbm = digits_only(visible_text(driver, "result-bbm-monthly"))
    initial_ev = digits_only(visible_text(driver, "result-ev-monthly"))
    initial_savings = digits_only(visible_text(driver, "result-savings-monthly"))

    select_el = by_testid(driver, "maintenance-select-vehicle")
    select = Select(select_el)
    avanza_option = next(
        opt for opt in select.options if "Toyota Avanza" in opt.text
    )
    select.select_by_value(avanza_option.get_attribute("value"))

    WebDriverWait(driver, 10).until(
        lambda d: digits_only(visible_text(d, "result-bbm-monthly")) != initial_bbm
    )

    updated_bbm = digits_only(visible_text(driver, "result-bbm-monthly"))
    updated_ev = digits_only(visible_text(driver, "result-ev-monthly"))
    updated_savings = digits_only(visible_text(driver, "result-savings-monthly"))

    assert updated_bbm != initial_bbm
    assert updated_ev != initial_ev
    assert updated_savings != initial_savings


# ============================================================
# TC.PRW.002.002 — Perubahan Slider Jarak Tempuh Harian
# ============================================================
def test_tc_prw_002_002_change_daily_distance_slider(driver):
    wait_for_default_vario_loaded(driver)

    initial_bbm_yearly = digits_only(visible_text(driver, "result-bbm-yearly"))
    initial_ev_yearly = digits_only(visible_text(driver, "result-ev-yearly"))

    slider = by_testid(driver, "maintenance-slider-distance")
    set_react_range_value(driver, slider, "100")

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "maintenance-distance-value") == "100 km"
    )
    WebDriverWait(driver, 10).until(
        lambda d: digits_only(visible_text(d, "result-bbm-yearly")) > initial_bbm_yearly
    )

    updated_bbm_yearly = digits_only(visible_text(driver, "result-bbm-yearly"))
    updated_ev_yearly = digits_only(visible_text(driver, "result-ev-yearly"))
    assert updated_bbm_yearly == 3800000
    assert updated_ev_yearly > initial_ev_yearly


# ============================================================
# TC.PRW.002.003 — Perubahan Slider Periode Kepemilikan
# ============================================================
def test_tc_prw_002_003_change_ownership_period_slider(driver):
    wait_for_default_vario_loaded(driver)

    slider = by_testid(driver, "maintenance-slider-period")
    set_react_range_value(driver, slider, "5")

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "maintenance-period-value") == "5 Tahun"
    )
    WebDriverWait(driver, 10).until(
        lambda d: "AKUMULASI 5 TAHUN KEPEMILIKAN"
        in visible_text(d, "result-accumulation-title").upper()
    )
    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "result-accumulated-bbm") == "Rp 12.100.000"
    )

    assert visible_text(driver, "result-accumulated-ev") == "Rp 3.625.000"
    assert visible_text(driver, "result-accumulated-savings") == "Rp 8.475.000"


# ============================================================
# TC.PRW.003.001 — Uncheck Sebagian Komponen Servis BBM
# ============================================================
def test_tc_prw_003_001_uncheck_partial_maintenance_component(driver):
    wait_for_default_vario_loaded(driver)

    pajak_checkbox = by_testid(driver, "maintenance-check-pajak")
    assert pajak_checkbox.is_selected()
    driver.execute_script("arguments[0].click();", pajak_checkbox)

    WebDriverWait(driver, 10).until(
        lambda d: "Rp 2.070.000" in visible_text(d, "result-bbm-yearly")
    )
    assert visible_text(driver, "result-bbm-monthly") == "Rp 172.500"


# ============================================================
# TC.PRW.003.002 — Uncheck Seluruh Komponen Servis BBM (Boundary Value)
# ============================================================
def test_tc_prw_003_002_uncheck_all_maintenance_components_boundary(driver):
    wait_for_default_vario_loaded(driver)

    for check_id in [
        "maintenance-check-oli",
        "maintenance-check-busi",
        "maintenance-check-tuneup",
        "maintenance-check-rem",
        "maintenance-check-pajak",
    ]:
        cb = by_testid(driver, check_id)
        if cb.is_selected():
            driver.execute_script("arguments[0].click();", cb)

    WebDriverWait(driver, 10).until(
        lambda d: visible_text(d, "result-bbm-monthly") == "Rp 0"
    )
    assert "Rp 0" in visible_text(driver, "result-bbm-yearly")
    assert visible_text(driver, "result-accumulated-bbm") == "Rp 0"

    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "NaN" not in body_text
    assert "Infinity" not in body_text


# ============================================================
# TC.PRW.003.003 — Rincian Komponen Servis Berkala (BBM vs EV)
# ============================================================
def test_tc_prw_003_003_verify_periodic_maintenance_breakdown(driver):
    wait_for_default_vario_loaded(driver)

    bbm_items = driver.find_elements(By.CSS_SELECTOR, '[data-testid="breakdown-bbm-item"]')
    ev_items = driver.find_elements(By.CSS_SELECTOR, '[data-testid="breakdown-ev-item"]')

    assert len(bbm_items) == 5
    assert len(ev_items) == 4

    bbm_text = visible_text(driver, "breakdown-bbm-components")
    for expected in [
        "Oli",
        "Busi",
        "Tune-Up",
        "Kampas Rem",
        "Pajak STNK",
        "Rp 630.000",
        "Rp 180.000",
        "Rp 720.000",
        "Rp 540.000",
        "Rp 350.000",
    ]:
        assert expected in bbm_text

    ev_text = visible_text(driver, "breakdown-ev-components")
    for expected in [
        "Jasa Servis Motor Listrik",
        "Regenerative",
        "Baterai",
        "SoH",
        "Pajak STNK",
        "Rp 225.000",
        "Rp 300.000",
        "Rp 150.000",
        "Rp 50.000",
    ]:
        assert expected in ev_text
