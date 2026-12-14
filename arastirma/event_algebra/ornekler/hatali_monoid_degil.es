# EVENT SCRIPT — örnek 2: DERLEYİCİNİN REDDETMESİ GEREKEN program
# 'median' birleşmeli bir birleştirmeye sahip değildir (iki medyandan birleşik medyan çıkmaz);
# incremental = true iken kabul edilmez.
ENGINE "REJECT_DEMO"
SOURCE BTCUSDT DAY 2026-11-29 LIMIT 10000

PATH:
    time, price

UPDATE:
    incremental = true

STATE:
    med = median(price) per events(1000)
