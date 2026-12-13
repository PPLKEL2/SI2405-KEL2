import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  UNSET_OPERATIONAL_STATUS_LABEL,
  escapeHtml,
  formatOperationalStatusTimestamp,
  getOperationalStatusPresentation,
} from "./operational-status.ts";

describe("PBI 25 Frontend Operational Status Helper Suite", () => {
  test("getOperationalStatusPresentation: mengembalikan label & warna yang sesuai untuk 3 status valid", () => {
    const beroperasi = getOperationalStatusPresentation("Beroperasi");
    assert.equal(beroperasi.label, "Beroperasi");
    assert.equal(beroperasi.isSet, true);

    const tutup = getOperationalStatusPresentation("Tutup Sementara");
    assert.equal(tutup.label, "Tutup Sementara");
    assert.equal(tutup.isSet, true);

    const perbaikan = getOperationalStatusPresentation("Dalam Perbaikan");
    assert.equal(perbaikan.label, "Dalam Perbaikan");
    assert.equal(perbaikan.isSet, true);
  });

  test("getOperationalStatusPresentation: menampilkan 'Status belum diperbarui' bila status kosong/null (tidak otomatis Beroperasi)", () => {
    const fromNull = getOperationalStatusPresentation(null);
    assert.equal(fromNull.label, UNSET_OPERATIONAL_STATUS_LABEL);
    assert.equal(fromNull.label, "Status belum diperbarui");
    assert.equal(fromNull.isSet, false);

    const fromUndefined = getOperationalStatusPresentation(undefined);
    assert.equal(fromUndefined.label, "Status belum diperbarui");
    assert.equal(fromUndefined.isSet, false);
  });

  test("formatOperationalStatusTimestamp: memformat ISO timestamp ke WIB dan menangani nilai kosong", () => {
    const formatted = formatOperationalStatusTimestamp(
      "2026-12-10T02:00:00.000Z"
    );
    assert.ok(formatted.includes("WIB"));
    assert.ok(formatted.includes("2026"));

    assert.equal(formatOperationalStatusTimestamp(null), "—");
    assert.equal(formatOperationalStatusTimestamp("invalid-date"), "—");
  });

  test("escapeHtml: mengamankan karakter khusus HTML untuk popup Leaflet", () => {
    assert.equal(
      escapeHtml('<script>alert("x")</script> & \'test\''),
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;"
    );
  });
});

