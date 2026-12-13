"""
Pengujian E2E Selenium untuk PBI 18 (KEL2-80):
Estimasi Biaya Penggantian Baterai EV.

Cara pakai:
  1. Jalankan server terlebih dahulu di terminal lain:  npm run dev
  2. Jalankan tes ini:                                 python tests/e2e_pbi18_selenium.py
     - Tambahkan --headless jika tidak ingin membuka jendela Chrome.

Screenshot setiap test case disimpan di: tests/screenshots/pbi18/
"""

import sys
import time
import traceback
import urllib.request
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

FRONTEND_URL = "http://localhost:3000"
PAGE_URL = f"{FRONTEND_URL}/kalkulator/penggantian-baterai"
BACKEND_HEALTH_URL = "http://localhost:4000/api/v1/health"

HEADLESS = "--headless" in sys.argv
STEP_DELAY = 0 if HEADLESS else 0.6  # jeda agar langkah terlihat saat demo

SCREENSHOT_DIR = Path(__file__).resolve().parent / "screenshots" / "pbi18"

results = []  # (kode, nama, lulus, pesan)


# ---------------------------------------------------------------------------
# Utilitas
# ---------------------------------------------------------------------------
def is_url_up(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=3) as resp:
            return resp.status == 200
    except Exception:
        return False


def create_driver():
    opts = Options()
    if HEADLESS:
        opts.add_argument("--headless=new")
    opts.add_argument("--window-size=1440,900")
    opts.add_argument("--lang=id-ID")
    return webdriver.Chrome(options=opts)


def pause():
    if STEP_DELAY:
        time.sleep(STEP_DELAY)


def by_testid(testid: str):
    return (By.CSS_SELECTOR, f'[data-testid="{testid}"]')


def fill(driver, testid: str, value: str):
    """Mengisi input React (controlled component) dengan nilai baru."""
    el = driver.find_element(*by_testid(testid))
    driver.execute_script(
        """
        var el = arguments[0], val = arguments[1];
        var last = el.value;
        var setter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        if (el._valueTracker) { el._valueTracker.setValue(last); }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        """,
        el,
        value,
    )
    pause()


def click_calculate(driver):
    btn = driver.find_element(*by_testid("calculate-replacement-button"))
    driver.execute_script("arguments[0].click();", btn)
    pause()


def text_of(driver, testid: str) -> str:
    return driver.find_element(*by_testid(testid)).text.strip()


def wait_text_equals(wait, testid: str, expected: str):
    wait.until(lambda d: d.find_element(*by_testid(testid)).text.strip() == expected)


def wait_validation_contains(wait, substring: str):
    wait.until(
        lambda d: any(
            substring.lower() in el.text.lower()
            for el in d.find_elements(*by_testid("validation-message"))
        )
    )


def click_reset(driver, wait):
    btn = driver.find_element(
        By.XPATH, '//div[@data-testid="validation-message"]//button'
    )
    driver.execute_script("arguments[0].click();", btn)
    wait.until(lambda d: len(d.find_elements(*by_testid("validation-message"))) == 0)
    pause()


def screenshot(driver, code: str):
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    driver.save_screenshot(str(SCREENSHOT_DIR / f"{code}.png"))


def run_case(driver, code: str, name: str, fn):
    try:
        fn()
        screenshot(driver, code)
        results.append((code, name, True, ""))
        print(f"  [LULUS] {code} - {name}")
    except Exception as exc:
        screenshot(driver, f"{code}-GAGAL")
        msg = str(exc).strip().splitlines()[0] if str(exc).strip() else type(exc).__name__
        results.append((code, name, False, msg))
        print(f"  [GAGAL] {code} - {name}\n          -> {msg}")


def open_page(driver, wait):
    driver.get(PAGE_URL)
    wait.until(EC.visibility_of_element_located(by_testid("total-replacement-cost")))
    # Tunggu data katalog EV dari backend dimuat ke dropdown
    wait.until(
        lambda d: len(Select(d.find_element(*by_testid("ev-preset-select"))).options) > 1
    )
    time.sleep(0.8)


def reset_to_car_default(driver, wait):
    Select(driver.find_element(*by_testid("ev-preset-select"))).select_by_value("custom")
    Select(driver.find_element(*by_testid("price-preset-select"))).select_by_value(
        "lfp_car_standard"
    )
    pause()
    fill(driver, "battery-capacity-input", "40")
    fill(driver, "horizon-years-input", "8")
    click_calculate(driver)


# ---------------------------------------------------------------------------
# Test case
# ---------------------------------------------------------------------------
def build_cases(driver, wait):
    def tc00_page_loads():
        h1 = driver.find_element(By.TAG_NAME, "h1").text.lower()
        assert "penggantian baterai" in h1, f"Judul halaman: {h1}"
        assert "/login" not in driver.current_url, "Guest tidak boleh diarahkan ke /login"

    def tc01_normal_car():
        reset_to_car_default(driver, wait)
        wait_text_equals(wait, "total-replacement-cost", "Rp 91.500.000")
        wait_text_equals(wait, "annual-reserve-cost", "Rp 11.437.500")
        wait_text_equals(wait, "monthly-reserve-cost", "Rp 953.125")
        wait_text_equals(wait, "pack-cost-result", "Rp 88.000.000")
        wait_text_equals(wait, "installation-cost-result", "Rp 3.500.000")

    def tc02_decimal_comma():
        fill(driver, "battery-capacity-input", "37,9")
        click_calculate(driver)
        wait_text_equals(wait, "total-replacement-cost", "Rp 86.880.000")
        wait_text_equals(wait, "annual-reserve-cost", "Rp 10.860.000")
        wait_text_equals(wait, "monthly-reserve-cost", "Rp 905.000")

    def tc03_motor_price_preset():
        Select(driver.find_element(*by_testid("price-preset-select"))).select_by_value(
            "lfp_motorcycle_pack"
        )
        pause()
        price = driver.find_element(*by_testid("price-per-kwh-input")).get_attribute("value")
        install = driver.find_element(*by_testid("installation-fee-input")).get_attribute("value")
        horizon = driver.find_element(*by_testid("horizon-years-input")).get_attribute("value")
        assert price == "2400000", f"Harga per kWh: {price}"
        assert install == "500000", f"Biaya instalasi: {install}"
        assert horizon == "3", f"Periode: {horizon}"
        fill(driver, "battery-capacity-input", "3,75")
        click_calculate(driver)
        wait_text_equals(wait, "total-replacement-cost", "Rp 9.500.000")

    def tc04_select_ev_from_catalog():
        ev_select = Select(driver.find_element(*by_testid("ev-preset-select")))
        motor = next((o for o in ev_select.options if "Motor)" in o.text), None)
        mobil = next((o for o in ev_select.options if "Mobil)" in o.text), None)
        assert motor is not None and mobil is not None, "Katalog EV harus berisi motor & mobil"

        ev_select.select_by_visible_text(motor.text)
        wait.until(
            lambda d: Select(d.find_element(*by_testid("price-preset-select")))
            .first_selected_option.get_attribute("value") == "lfp_motorcycle_pack"
        )
        cap = driver.find_element(*by_testid("battery-capacity-input")).get_attribute("value")
        assert cap and float(cap) > 0, f"Kapasitas tidak terisi otomatis: {cap}"
        pause()

        ev_select = Select(driver.find_element(*by_testid("ev-preset-select")))
        ev_select.select_by_visible_text(mobil.text)
        wait.until(
            lambda d: Select(d.find_element(*by_testid("price-preset-select")))
            .first_selected_option.get_attribute("value") == "lfp_car_standard"
        )
        pause()

    def tc05_units_and_period():
        reset_to_car_default(driver, wait)
        wait_text_equals(wait, "total-replacement-cost", "Rp 91.500.000")
        assert "/ kWh" in text_of(driver, "price-unit-label")
        assert "2026" in text_of(driver, "reference-period-badge")
        assert "8 Tahun (96 Bulan)" in text_of(driver, "horizon-period-label")
        table = text_of(driver, "replacement-breakdown-table")
        assert "Rp/kWh" in table and "IDR" in table, "Tabel belum menampilkan satuan"

    def make_validation_case(testid: str, value: str, expected: str):
        def _case():
            fill(driver, testid, value)
            click_calculate(driver)
            wait_validation_contains(wait, expected)
            screenshot(driver, f"validasi-{testid}-{value or 'kosong'}")
            click_reset(driver, wait)
        return _case

    def tc12_reset_button():
        fill(driver, "battery-capacity-input", "abcd")
        click_calculate(driver)
        wait_validation_contains(wait, "format kapasitas")
        click_reset(driver, wait)
        value = driver.find_element(*by_testid("battery-capacity-input")).get_attribute("value")
        assert value == "40", f"Kapasitas setelah reset: {value}"

    def tc13_estimation_marker():
        assert "estimasi" in text_of(driver, "estimation-badge").lower()
        assert "estimasi" in text_of(driver, "estimation-disclaimer").lower()

    return [
        ("TC-00", "Halaman terbuka tanpa login", tc00_page_loads),
        ("TC-01", "Hitung normal mobil 40 kWh, LFP, 8 tahun", tc01_normal_car),
        ("TC-02", "Kapasitas desimal pakai koma (37,9)", tc02_decimal_comma),
        ("TC-03", "Ganti kategori harga ke baterai motor", tc03_motor_price_preset),
        ("TC-04", "Pilih EV dari katalog (motor lalu mobil)", tc04_select_ev_from_catalog),
        ("TC-05", "Satuan & periode harga tampil jelas", tc05_units_and_period),
        ("TC-06", "Kapasitas kosong ditolak",
            make_validation_case("battery-capacity-input", "", "wajib diisi")),
        ("TC-07a", "Kapasitas berisi huruf 'abcd' ditolak",
            make_validation_case("battery-capacity-input", "abcd", "format kapasitas")),
        ("TC-08a", "Kapasitas 0 ditolak",
            make_validation_case("battery-capacity-input", "0", "1 s.d. 500")),
        ("TC-08b", "Kapasitas 600 ditolak",
            make_validation_case("battery-capacity-input", "600", "1 s.d. 500")),
        ("TC-09a", "Harga per kWh 50000 ditolak",
            make_validation_case("price-per-kwh-input", "50000", "Rp 100.000")),
        ("TC-09b", "Harga per kWh 'abcd' ditolak",
            make_validation_case("price-per-kwh-input", "abcd", "format harga")),
        ("TC-10a", "Biaya instalasi negatif ditolak",
            make_validation_case("installation-fee-input", "-100", "instalasi")),
        ("TC-10b", "Biaya instalasi kosong ditolak",
            make_validation_case("installation-fee-input", "", "instalasi")),
        ("TC-11a", "Periode 0 tahun ditolak",
            make_validation_case("horizon-years-input", "0", "1 s.d. 20")),
        ("TC-11b", "Periode desimal 3.5 ditolak",
            make_validation_case("horizon-years-input", "3.5", "periode perencanaan")),
        ("TC-11c", "Periode 25 tahun ditolak",
            make_validation_case("horizon-years-input", "25", "1 s.d. 20")),
        ("TC-11d", "Periode berisi huruf 'abcd' ditolak",
            make_validation_case("horizon-years-input", "abcd", "periode perencanaan")),
        ("TC-12", "Tombol 'Reset ke Default' memulihkan nilai", tc12_reset_button),
        ("TC-13", "Hasil ditandai sebagai estimasi", tc13_estimation_marker),
    ]


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main() -> int:
    if not is_url_up(f"{FRONTEND_URL}/"):
        print("Frontend (localhost:3000) belum berjalan. Jalankan dulu: npm run dev")
        return 1
    if not is_url_up(BACKEND_HEALTH_URL):
        print("[Peringatan] Backend (localhost:4000) belum berjalan; "
              "halaman akan memakai perhitungan cadangan lokal.")

    print("=== E2E Selenium PBI 18 (KEL2-80): Estimasi Biaya Penggantian Baterai EV ===")
    driver = create_driver()
    wait = WebDriverWait(driver, 15)
    try:
        open_page(driver, wait)
        for code, name, fn in build_cases(driver, wait):
            run_case(driver, code, name, fn)
    finally:
        driver.quit()

    passed = sum(1 for r in results if r[2])
    failed = len(results) - passed
    print(f"\nHasil: {passed} lulus, {failed} gagal dari {len(results)} test case.")
    print(f"Screenshot tersimpan di: {SCREENSHOT_DIR}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        sys.exit(1)
