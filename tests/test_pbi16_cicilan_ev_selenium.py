"""
Test Suite Automasi E2E Selenium — PBI 16: Estimasi Dana Awal & Cicilan Pembelian EV
Halaman  : /kalkulator/cicilan-ev
Framework: PyTest + Selenium WebDriver

Subtask yang diuji:
- Form input harga kendaraan & uang muka
- Pilihan tenor pembayaran
- Validasi harga, uang muka, dan tenor
- Perhitungan estimasi cicilan
- Tampilan hasil simulasi pembayaran

Prasyarat: backendQ (port 4000) dan frontendQ (port 3000) sedang berjalan.
"""

import os
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
PAGE_URL = f"{BASE_URL}/kalkulator/cicilan-ev"


@pytest.fixture
def driver():
    options = webdriver.ChromeOptions()
    if os.getenv("HEADLESS", "0") == "1":
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,1000")
    browser = webdriver.Chrome(options=options)
    yield browser
    browser.quit()


def tid(driver, test_id, timeout=10):
    return WebDriverWait(driver, timeout).until(
        EC.presence_of_element_located((By.CSS_SELECTOR, f'[data-testid="{test_id}"]'))
    )


def type_into(element, text):
    element.click()
    element.send_keys(Keys.CONTROL, "a")
    element.send_keys(Keys.BACKSPACE)
    if text:
        element.send_keys(text)


def fill(driver, price, dp, tenor=36, rate="6"):
    driver.get(PAGE_URL)
    type_into(tid(driver, "vehicle-price-input"), price)
    type_into(tid(driver, "down-payment-input"), dp)
    tid(driver, f"tenor-{tenor}").click()
    type_into(tid(driver, "interest-rate-input"), rate)


def text_of(driver, test_id):
    return tid(driver, test_id).text.replace("\u00a0", " ")


def test_tenor_options_available(driver):
    driver.get(PAGE_URL)
    for t in (12, 24, 36, 48, 60):
        assert tid(driver, f"tenor-{t}").is_displayed()


def test_input_is_formatted_with_thousand_separator(driver):
    driver.get(PAGE_URL)
    price = tid(driver, "vehicle-price-input")
    type_into(price, "300000000")
    assert price.get_attribute("value") == "300.000.000"


def test_calculation_result_matches_formula(driver):
    # 300 jt, DP 60 jt, 36 bulan, 6% flat -> cicilan Rp 7.866.667
    fill(driver, "300000000", "60000000", 36, "6")
    WebDriverWait(driver, 10).until(
        EC.text_to_be_present_in_element(
            (By.CSS_SELECTOR, '[data-testid="result-monthly"]'), "7.866.667"
        )
    )
    assert "60.000.000" in text_of(driver, "result-initial-funds")
    assert "240.000.000" in text_of(driver, "result-principal")


def test_longer_tenor_lowers_monthly_installment(driver):
    fill(driver, "300000000", "60000000", 12, "6")
    WebDriverWait(driver, 10).until(
        EC.text_to_be_present_in_element((By.CSS_SELECTOR, '[data-testid="result-monthly"]'), "Rp")
    )
    monthly_12 = text_of(driver, "result-monthly")
    tid(driver, "tenor-60").click()
    WebDriverWait(driver, 10).until(
        lambda d: text_of(d, "result-monthly") != monthly_12
    )
    to_int = lambda s: int("".join(c for c in s if c.isdigit()))
    assert to_int(text_of(driver, "result-monthly")) < to_int(monthly_12)


def test_empty_price_shows_validation_and_hides_result(driver):
    driver.get(PAGE_URL)
    tid(driver, "calculate-button").click()
    assert "Harga kendaraan wajib diisi" in text_of(driver, "validation-message")
    assert tid(driver, "result-placeholder").is_displayed()


def test_down_payment_must_be_less_than_price(driver):
    fill(driver, "300000000", "300000000", 36, "6")
    assert "lebih kecil dari harga" in text_of(driver, "validation-message")


def test_price_below_minimum_is_rejected(driver):
    fill(driver, "500000", "0", 36, "6")
    assert "minimal" in text_of(driver, "validation-message")


def test_non_numeric_characters_are_ignored(driver):
    driver.get(PAGE_URL)
    price = tid(driver, "vehicle-price-input")
    type_into(price, "abc250000000xyz")
    assert price.get_attribute("value") == "250.000.000"
