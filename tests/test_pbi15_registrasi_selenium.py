"""
Test Suite Automasi E2E Selenium — PBI 15: Registrasi Akun Pengguna Baru
Halaman  : /register
Framework: PyTest + Selenium WebDriver

Prasyarat: backendQ (port 4000) dan frontendQ (port 3000) sedang berjalan.
Setiap tes memakai email unik agar tidak bentrok dengan akun yang sudah ada.
"""

import os
import time
import uuid
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
REGISTER_URL = f"{BASE_URL}/register"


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


def unique_email():
    return f"uji.{uuid.uuid4().hex[:10]}@example.com"


def fill(driver, name="Budi Santoso", email=None, password="Rahasia2026x", confirm=None):
    driver.get(REGISTER_URL)
    tid(driver, "register-name").send_keys(name)
    tid(driver, "register-email").send_keys(email if email is not None else unique_email())
    tid(driver, "register-password").send_keys(password)
    tid(driver, "register-confirm-password").send_keys(password if confirm is None else confirm)


def submit(driver):
    tid(driver, "register-submit").click()


def test_register_page_shows_required_fields(driver):
    driver.get(REGISTER_URL)
    for t in ("register-name", "register-email", "register-password", "register-confirm-password", "register-submit"):
        assert tid(driver, t).is_displayed()


def test_empty_form_shows_validation_errors(driver):
    driver.get(REGISTER_URL)
    submit(driver)
    for field in ("name", "email", "password", "confirmPassword"):
        assert tid(driver, f"error-{field}").is_displayed()


def test_invalid_email_is_rejected(driver):
    fill(driver, email="bukan-email")
    submit(driver)
    assert "Format email tidak valid" in tid(driver, "error-email").text


def test_short_password_is_rejected(driver):
    fill(driver, password="abc12")
    submit(driver)
    assert "minimal 8" in tid(driver, "error-password").text


def test_password_without_number_is_rejected(driver):
    fill(driver, password="hanyahuruf")
    submit(driver)
    assert "huruf dan satu angka" in tid(driver, "error-password").text


def test_password_confirmation_mismatch(driver):
    fill(driver, confirm="BedaSandi2026")
    submit(driver)
    assert "tidak sama" in tid(driver, "error-confirmPassword").text


def test_toggle_show_password(driver):
    driver.get(REGISTER_URL)
    pw = tid(driver, "register-password")
    assert pw.get_attribute("type") == "password"
    tid(driver, "register-toggle-password").click()
    assert pw.get_attribute("type") == "text"


def test_successful_registration_logs_in_and_redirects(driver):
    fill(driver)
    submit(driver)
    WebDriverWait(driver, 15).until(lambda d: "/register" not in d.current_url)
    assert "/kalkulator/bbm" in driver.current_url


def test_duplicate_email_is_rejected(driver):
    email = unique_email()
    fill(driver, email=email)
    submit(driver)
    WebDriverWait(driver, 15).until(lambda d: "/register" not in d.current_url)
    driver.delete_all_cookies()
    fill(driver, email=email)
    submit(driver)
    assert "sudah terdaftar" in tid(driver, "register-error").text


def test_registered_account_can_login(driver):
    email = unique_email()
    fill(driver, email=email, password="KataSandiBaru88")
    submit(driver)
    WebDriverWait(driver, 15).until(lambda d: "/register" not in d.current_url)
    driver.delete_all_cookies()
    driver.get(f"{BASE_URL}/login")
    tid(driver, "login-email").send_keys(email)
    tid(driver, "login-password").send_keys("KataSandiBaru88")
    tid(driver, "login-submit").click()
    WebDriverWait(driver, 15).until(lambda d: "/login" not in d.current_url)
    assert "/kalkulator/bbm" in driver.current_url


def test_login_page_links_to_register(driver):
    driver.get(f"{BASE_URL}/login")
    tid(driver, "login-register-link").click()
    WebDriverWait(driver, 10).until(EC.url_contains("/register"))
