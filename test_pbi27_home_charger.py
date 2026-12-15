"""
Test Suite Automasi E2E Selenium - PBI 27 (KEL2-220..225)
Manajemen Katalog Home Charger oleh Admin Mitra & Integrasi ke PBI 19

Konfigurasi via Environment Variables (opsional):
- MOBILITIQ_BASE_URL       : URL frontend (default: http://localhost:3000)
- MOBILITIQ_API_BASE_URL   : URL backend API (default: http://localhost:4000/api/v1)
- QA_FACILITY_NAME         : Nama fasilitas / sumber data QA (default: QA Home Charger Hub)
- QA_MITRA_1_EMAIL         : Email Admin Mitra 1 QA (default: mitra@mobilitiq.id)
- QA_MITRA_1_PASSWORD      : Password Admin Mitra 1 QA (default: Mitra123!)
- QA_MITRA_2_EMAIL         : Email Admin Mitra 2 QA (default: mitra2@mobilitiq.id)
- QA_MITRA_2_PASSWORD      : Password Admin Mitra 2 QA (default: Mitra123!)
- QA_USER_EMAIL            : Email Pengguna QA (default: pengguna@mobilitiq.id)
- QA_USER_PASSWORD         : Password Pengguna QA (default: Pengguna123!)
- QA_BROWSER_HEADLESS      : "1" atau "true" untuk mode headless
- QA_CHROME_PROFILE_DIR    : Path profil Chrome kustom (opsional)
- QA_CHROME_BINARY         : Path binary Chrome kustom (opsional)
- QA_STEP_DELAY_SECONDS    : Jeda per langkah dalam detik (default: 2)

Jalankan:
    pytest test_pbi27_home_charger.py -v -s
"""

import json
import os
import time
import urllib.error
import urllib.request
import uuid
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

BASE_URL = os.getenv("MOBILITIQ_BASE_URL", "http://localhost:3000").rstrip("/")
API_BASE_URL = os.getenv("MOBILITIQ_API_BASE_URL", "http://localhost:4000/api/v1").rstrip("/")
MITRA_CHARGER_URL = f"{BASE_URL}/mitra/home-charger"
PBI19_URL = f"{BASE_URL}/kalkulator/charging-rumah"
LOGIN_URL = f"{BASE_URL}/login"

QA_FACILITY_NAME = os.getenv("QA_FACILITY_NAME", "QA Home Charger Hub")
QA_MITRA_1_EMAIL = os.getenv("QA_MITRA_1_EMAIL", "mitra@mobilitiq.id")
QA_MITRA_1_PASSWORD = os.getenv("QA_MITRA_1_PASSWORD", "Mitra123!")
QA_MITRA_2_EMAIL = os.getenv("QA_MITRA_2_EMAIL", "mitra2@mobilitiq.id")
QA_MITRA_2_PASSWORD = os.getenv("QA_MITRA_2_PASSWORD", "Mitra123!")
QA_USER_EMAIL = os.getenv("QA_USER_EMAIL", "pengguna@mobilitiq.id")
QA_USER_PASSWORD = os.getenv("QA_USER_PASSWORD", "Pengguna123!")
STEP_DELAY_SECONDS = max(0.0, float(os.getenv("QA_STEP_DELAY_SECONDS", "2")))


def step_pause(seconds: float = STEP_DELAY_SECONDS):
    if seconds > 0:
        time.sleep(seconds)


def _is_truthy(val: str) -> bool:
    return val.strip().lower() in {"1", "true", "yes", "on"}


@pytest.fixture(scope="function")
def driver():
    chrome_options = Options()
    if _is_truthy(os.getenv("QA_BROWSER_HEADLESS", "0")):
        chrome_options.add_argument("--headless=new")

    profile_dir = os.getenv("QA_CHROME_PROFILE_DIR", "").strip()
    if profile_dir:
        chrome_options.add_argument(f"--user-data-dir={profile_dir}")
    else:
        chrome_options.add_argument("--guest")

    chrome_binary = os.getenv("QA_CHROME_BINARY", "").strip()
    if chrome_binary:
        chrome_options.binary_location = chrome_binary

    chrome_options.add_experimental_option(
        "prefs",
        {
            "credentials_enable_service": False,
            "profile.password_manager_enabled": False,
            "profile.password_manager_leak_detection": False,
        },
    )
    chrome_options.add_argument("--disable-features=PasswordLeakDetection")
    chrome_options.add_argument("--start-maximized")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--disable-dev-shm-usage")

    d = webdriver.Chrome(options=chrome_options)
    if not _is_truthy(os.getenv("QA_BROWSER_HEADLESS", "0")):
        d.maximize_window()
    else:
        d.set_window_size(1440, 900)
    d.implicitly_wait(5)
    yield d
    d.quit()


def set_react_input(driver, element, value: str):
    driver.execute_script(
        """
        var el = arguments[0];
        var lastVal = el.value;
        el.value = arguments[1];
        if (el._valueTracker) el._valueTracker.setValue(lastVal);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        """,
        element,
        value,
    )


def login_via_ui(driver, email: str, password: str, expected_path_fragment: str):
    driver.get(LOGIN_URL)
    wait = WebDriverWait(driver, 10)
    email_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="login-email"]')))
    pass_el = driver.find_element(By.CSS_SELECTOR, '[data-testid="login-password"]')
    set_react_input(driver, email_el, email)
    set_react_input(driver, pass_el, password)
    step_pause()
    driver.find_element(By.CSS_SELECTOR, '[data-testid="login-submit"]').click()
    wait.until(lambda d: expected_path_fragment in d.current_url)
    step_pause()


def logout_via_ui(driver):
    wait = WebDriverWait(driver, 10)
    btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="logout-button"]')))
    driver.execute_script("arguments[0].click();", btn)
    wait.until(lambda d: "/login" in d.current_url)


def api_login_cookie(email: str, password: str) -> str:
    req = urllib.request.Request(
        f"{API_BASE_URL}/auth/login",
        data=json.dumps({"email": email, "password": password}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        raw_cookie = resp.headers.get("Set-Cookie", "")
        return raw_cookie.split(";")[0]


def api_request(path: str, method: str = "GET", body=None, cookie: str = ""):
    headers = {"Content-Type": "application/json"}
    if cookie:
        headers["Cookie"] = cookie
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(f"{API_BASE_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


def fill_charger_form(driver, brand: str, model: str, power_kw: str, price_idr: str, connector: str, source: str, active: bool = True):
    wait = WebDriverWait(driver, 10)
    set_react_input(driver, wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="hc-form-brand"]'))), brand)
    set_react_input(driver, driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-model"]'), model)
    set_react_input(driver, driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-power"]'), power_kw)
    set_react_input(driver, driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-price"]'), price_idr)
    set_react_input(driver, driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-connector"]'), connector)
    set_react_input(driver, driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-source"]'), source)
    checkbox = driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-active"]')
    if checkbox.is_selected() != active:
        driver.execute_script("arguments[0].click();", checkbox)


def find_row_id_by_text(driver, text: str) -> str:
    rows = driver.find_elements(By.CSS_SELECTOR, 'tr[data-testid^="hc-row-"]')
    for row in rows:
        if text in row.text:
            return row.get_attribute("data-testid").replace("hc-row-", "")
    raise AssertionError(f"Baris produk '{text}' tidak ditemukan di tabel.")


def cleanup_qa_charger_via_api(cookie: str, product_id: str):
    if product_id:
        api_request(f"/mitra/home-chargers/{product_id}", method="DELETE", cookie=cookie)


# --- TC.HC.001 [Positive] Menampilkan form tambah & daftar produk home charger ---
def test_tc_hc_001_tampil_form_dan_daftar_home_charger(driver):
    login_via_ui(driver, QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD, "/mitra")
    driver.get(MITRA_CHARGER_URL)
    wait = WebDriverWait(driver, 10)

    form_card = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="hc-form-card"]')))
    table = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="hc-list-table"]')))
    assert form_card.is_displayed()
    assert table.is_displayed()
    step_pause()


# --- TC.HC.002 [Positive] Menambah produk home charger dengan data valid ---
def test_tc_hc_002_tambah_produk_home_charger_valid(driver):
    uid = uuid.uuid4().hex[:6]
    brand = f"QA-Brand-{uid}"
    model = f"Wallbox-{uid}"
    cookie = api_login_cookie(QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD)
    created_id = ""
    try:
        login_via_ui(driver, QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD, "/mitra")
        driver.get(MITRA_CHARGER_URL)
        wait = WebDriverWait(driver, 10)

        fill_charger_form(driver, brand, model, "7.4", "13500000", "Type 2", QA_FACILITY_NAME, active=True)
        step_pause()
        driver.execute_script("arguments[0].click();", driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-submit"]'))

        success = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="mitra-hc-success"]')))
        assert "berhasil" in success.text.lower()
        created_id = find_row_id_by_text(driver, f"{brand} {model}")
        step_pause()
    finally:
        cleanup_qa_charger_via_api(cookie, created_id)


# --- TC.HC.003 [Negative] Menolak nama (merek/model), daya, atau harga kosong ---
def test_tc_hc_003_validasi_field_kosong_ditolak(driver):
    login_via_ui(driver, QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD, "/mitra")
    driver.get(MITRA_CHARGER_URL)
    wait = WebDriverWait(driver, 10)

    fill_charger_form(driver, "", "", "", "", "Type 2", QA_FACILITY_NAME, active=True)
    step_pause()
    driver.execute_script("arguments[0].click();", driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-submit"]'))

    error_box = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="mitra-hc-error"]')))
    assert "wajib diisi" in error_box.text.lower()
    step_pause()


# --- TC.HC.004 [Negative] Menolak daya dan harga bernilai nol atau negatif ---
def test_tc_hc_004_validasi_daya_dan_harga_nol_atau_negatif(driver):
    uid = uuid.uuid4().hex[:6]
    login_via_ui(driver, QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD, "/mitra")
    driver.get(MITRA_CHARGER_URL)
    wait = WebDriverWait(driver, 10)

    fill_charger_form(driver, f"QA-{uid}", "ZeroPower", "0", "-100000", "Type 2", QA_FACILITY_NAME, active=True)
    step_pause()
    driver.execute_script("arguments[0].click();", driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-submit"]'))
    err1 = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="mitra-hc-error"]')))
    assert "lebih besar dari 0" in err1.text.lower()
    step_pause()

    fill_charger_form(driver, f"QA-{uid}", "NegPower", "-2.2", "0", "Type 2", QA_FACILITY_NAME, active=True)
    step_pause()
    driver.execute_script("arguments[0].click();", driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-submit"]'))
    err2 = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="mitra-hc-error"]')))
    assert "lebih besar dari 0" in err2.text.lower()
    step_pause()


# --- TC.HC.005 [Positive] Melihat detail, mengubah, menonaktifkan, mengaktifkan, & menghapus produk ---
def test_tc_hc_005_detail_ubah_toggle_dan_hapus_produk(driver):
    uid = uuid.uuid4().hex[:6]
    brand = f"QA-CRUD-{uid}"
    model = f"ModelA-{uid}"
    cookie = api_login_cookie(QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD)
    status, created = api_request(
        "/mitra/home-chargers",
        method="POST",
        cookie=cookie,
        body={
            "brand": brand,
            "modelName": model,
            "chargerPowerKw": 3.5,
            "connectorType": "Type 2",
            "devicePriceIdr": 6500000,
            "dataSource": QA_FACILITY_NAME,
            "isActive": True,
        },
    )
    assert status == 201
    product_id = created["data"]["id"]

    try:
        login_via_ui(driver, QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD, "/mitra")
        driver.get(MITRA_CHARGER_URL)
        wait = WebDriverWait(driver, 10)

        # Detail
        detail_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, f'[data-testid="hc-detail-btn-{product_id}"]')))
        driver.execute_script("arguments[0].click();", detail_btn)
        detail_panel = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="hc-detail-panel"]')))
        assert f"{brand} {model}" in detail_panel.text
        step_pause()

        # Ubah
        driver.execute_script("arguments[0].click();", driver.find_element(By.CSS_SELECTOR, f'[data-testid="hc-edit-btn-{product_id}"]'))
        fill_charger_form(driver, brand, f"ModelB-{uid}", "7.4", "11500000", "Type 2", QA_FACILITY_NAME, active=True)
        step_pause()
        driver.execute_script("arguments[0].click();", driver.find_element(By.CSS_SELECTOR, '[data-testid="hc-form-submit"]'))
        wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="mitra-hc-success"]')))
        row = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, f'[data-testid="hc-row-{product_id}"]')))
        assert f"ModelB-{uid}" in row.text
        step_pause()

        # Nonaktifkan -> Aktifkan kembali
        toggle_sel = f'[data-testid="hc-toggle-btn-{product_id}"]'
        driver.execute_script("arguments[0].click();", wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, toggle_sel))))
        wait.until(lambda d: d.find_element(By.CSS_SELECTOR, toggle_sel).text.strip() == "Aktifkan")
        step_pause()
        driver.execute_script("arguments[0].click();", wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, toggle_sel))))
        wait.until(lambda d: d.find_element(By.CSS_SELECTOR, toggle_sel).text.strip() == "Nonaktifkan")
        step_pause()

        # Hapus via UI (verifikasi dialog konfirmasi terpanggil lalu setujui)
        del_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, f'[data-testid="hc-delete-btn-{product_id}"]')))
        driver.execute_script(
            """
            window.__qaConfirmMsg = null;
            window.confirm = function(msg) { window.__qaConfirmMsg = msg; return true; };
            arguments[0].click();
            """,
            del_btn,
        )
        confirm_msg = wait.until(lambda d: d.execute_script("return window.__qaConfirmMsg;"))
        assert "hapus" in confirm_msg.lower()
        wait.until(EC.invisibility_of_element_located((By.CSS_SELECTOR, f'[data-testid="hc-row-{product_id}"]')))
        step_pause()
        product_id = ""
    finally:
        cleanup_qa_charger_via_api(cookie, product_id)


# --- TC.HC.006 [Security/RBAC] Mitra hanya dapat mengelola produk miliknya sendiri ---
def test_tc_hc_006_isolasi_kepemilikan_antar_mitra(driver):
    uid = uuid.uuid4().hex[:6]
    brand = f"QA-Own-{uid}"
    model = f"Private-{uid}"
    cookie_m1 = api_login_cookie(QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD)
    cookie_m2 = api_login_cookie(QA_MITRA_2_EMAIL, QA_MITRA_2_PASSWORD)
    status, created = api_request(
        "/mitra/home-chargers",
        method="POST",
        cookie=cookie_m1,
        body={
            "brand": brand,
            "modelName": model,
            "chargerPowerKw": 7.4,
            "connectorType": "Type 2",
            "devicePriceIdr": 12000000,
            "dataSource": QA_FACILITY_NAME,
            "isActive": True,
        },
    )
    assert status == 201
    product_id = created["data"]["id"]

    try:
        # Verifikasi API 403 dari Mitra 2
        code_get, _ = api_request(f"/mitra/home-chargers/{product_id}", cookie=cookie_m2)
        code_del, _ = api_request(f"/mitra/home-chargers/{product_id}", method="DELETE", cookie=cookie_m2)
        assert code_get == 403
        assert code_del == 403

        # Verifikasi UI Mitra 2 tidak melihat produk Mitra 1
        login_via_ui(driver, QA_MITRA_2_EMAIL, QA_MITRA_2_PASSWORD, "/mitra")
        driver.get(MITRA_CHARGER_URL)
        WebDriverWait(driver, 10).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="hc-form-card"]')))
        step_pause()
        assert len(driver.find_elements(By.CSS_SELECTOR, f'[data-testid="hc-row-{product_id}"]')) == 0
    finally:
        cleanup_qa_charger_via_api(cookie_m1, product_id)


# --- TC.HC.007 [Positive] Produk aktif muncul di PBI 19, daya terisi otomatis & terkunci, harga info ---
def test_tc_hc_007_integrasi_produk_aktif_ke_pbi19(driver):
    uid = uuid.uuid4().hex[:6]
    brand = f"QA-PBI19-{uid}"
    model = f"Wallbox74-{uid}"
    cookie_m1 = api_login_cookie(QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD)
    status, created = api_request(
        "/mitra/home-chargers",
        method="POST",
        cookie=cookie_m1,
        body={
            "brand": brand,
            "modelName": model,
            "chargerPowerKw": 7.4,
            "connectorType": "Type 2",
            "devicePriceIdr": 14900000,
            "dataSource": QA_FACILITY_NAME,
            "isActive": True,
        },
    )
    assert status == 201
    product_id = created["data"]["id"]

    try:
        login_via_ui(driver, QA_USER_EMAIL, QA_USER_PASSWORD, "/kalkulator")
        driver.get(PBI19_URL)
        wait = WebDriverWait(driver, 10)

        select_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="home-charger-select"]')))
        wait.until(lambda d: len(select_el.find_elements(By.CSS_SELECTOR, f'option[value="{product_id}"]')) > 0)
        Select(select_el).select_by_value(product_id)
        step_pause()

        power_input = driver.find_element(By.CSS_SELECTOR, '[data-testid="charger-power-input"]')
        assert power_input.get_attribute("value") == "7.4"
        assert not power_input.is_enabled()

        price_badge = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="selected-home-charger-price"]')))
        assert "14.900.000" in price_badge.text
        step_pause()
    finally:
        cleanup_qa_charger_via_api(cookie_m1, product_id)


# --- TC.HC.008 [Negative] Produk nonaktif dan terhapus tidak tersedia di PBI 19 ---
def test_tc_hc_008_produk_nonaktif_dan_terhapus_tidak_muncul_di_pbi19(driver):
    uid = uuid.uuid4().hex[:6]
    cookie_m1 = api_login_cookie(QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD)
    status, created = api_request(
        "/mitra/home-chargers",
        method="POST",
        cookie=cookie_m1,
        body={
            "brand": f"QA-Off-{uid}",
            "modelName": f"Temp-{uid}",
            "chargerPowerKw": 2.2,
            "connectorType": "Schuko",
            "devicePriceIdr": 3200000,
            "dataSource": QA_FACILITY_NAME,
            "isActive": False,
        },
    )
    assert status == 201
    product_id = created["data"]["id"]

    try:
        login_via_ui(driver, QA_USER_EMAIL, QA_USER_PASSWORD, "/kalkulator")
        driver.get(PBI19_URL)
        wait = WebDriverWait(driver, 10)
        select_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="home-charger-select"]')))
        step_pause()
        assert len(select_el.find_elements(By.CSS_SELECTOR, f'option[value="{product_id}"]')) == 0

        # Aktifkan sebentar lalu hapus, pastikan tetap tidak tersedia setelah dihapus
        api_request(f"/mitra/home-chargers/{product_id}/status", method="PATCH", cookie=cookie_m1, body={"isActive": True})
        api_request(f"/mitra/home-chargers/{product_id}", method="DELETE", cookie=cookie_m1)
        product_id = ""

        driver.refresh()
        select_after = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="home-charger-select"]')))
        step_pause()
        assert len(select_after.find_elements(By.CSS_SELECTOR, f'option[value="{created["data"]["id"]}"]')) == 0
    finally:
        cleanup_qa_charger_via_api(cookie_m1, product_id)


# --- TC.HC.009 [Positive] Pemilihan produk tidak memulai transaksi pembelian ---
def test_tc_hc_009_tidak_ada_transaksi_pembelian_atau_checkout(driver):
    uid = uuid.uuid4().hex[:6]
    cookie_m1 = api_login_cookie(QA_MITRA_1_EMAIL, QA_MITRA_1_PASSWORD)
    status, created = api_request(
        "/mitra/home-chargers",
        method="POST",
        cookie=cookie_m1,
        body={
            "brand": f"QA-Info-{uid}",
            "modelName": f"NoCart-{uid}",
            "chargerPowerKw": 7.4,
            "connectorType": "Type 2",
            "devicePriceIdr": 14500000,
            "dataSource": QA_FACILITY_NAME,
            "isActive": True,
        },
    )
    assert status == 201
    product_id = created["data"]["id"]

    try:
        login_via_ui(driver, QA_USER_EMAIL, QA_USER_PASSWORD, "/kalkulator")
        driver.get(PBI19_URL)
        wait = WebDriverWait(driver, 10)

        select_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="home-charger-select"]')))
        wait.until(lambda d: len(select_el.find_elements(By.CSS_SELECTOR, f'option[value="{product_id}"]')) > 0)
        Select(select_el).select_by_value(product_id)
        step_pause()

        info_box = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="selected-home-charger-info"]')))
        info_text = info_box.text.lower()
        assert "informasi saja" in info_text
        assert "bukan transaksi pembelian" in info_text
        step_pause()

        page_text = driver.find_element(By.TAG_NAME, "body").text.lower()
        for forbidden in ["keranjang", "checkout", "bayar sekarang", "beli sekarang"]:
            assert forbidden not in page_text
    finally:
        cleanup_qa_charger_via_api(cookie_m1, product_id)


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
