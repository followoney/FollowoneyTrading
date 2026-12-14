// Event Algebra — akış çekirdeği (yalnız std; harici bağımlılık yok)
//
// Derleme:  rustc -O -C target-cpu=native ea_kernel.rs -o ea_kernel.exe
// Komutlar:
//   fold     <incr_f64.bin> <N> <a> <b> <out.bin>        S <- S ⊗ exp(Δ) sıralı (Horner), f64
//   fold32   <incr_f64.bin> <N> <a> <b> <out.bin>        aynı, f32 aritmetiği (düşük donanım senaryosu)
//   foldmodp <incr_i64.bin> <N> <p> <a> <b> <out.bin>    T_k = k!·S_k mod p (kesin, deterministik)
//   chenbench <d> <N> <reps>                             iki imzanın Chen çarpımı süresi
//   latency  <incr_f64.bin> <N> <reps>                   tek parça güncelleme gecikmesi dağılımı
// Girdi dosyası: u64 m, u64 d, sonra m*d adet f64 (veya i64), little-endian.
use std::env;
use std::fs::File;
use std::io::{Read, Write};
use std::time::Instant;

fn read_incr_f64(path: &str) -> (usize, usize, Vec<f64>) {
    let mut f = File::open(path).expect("open");
    let mut buf = Vec::new();
    f.read_to_end(&mut buf).unwrap();
    let m = u64::from_le_bytes(buf[0..8].try_into().unwrap()) as usize;
    let d = u64::from_le_bytes(buf[8..16].try_into().unwrap()) as usize;
    let mut v = Vec::with_capacity(m * d);
    for i in 0..m * d {
        let o = 16 + 8 * i;
        v.push(f64::from_le_bytes(buf[o..o + 8].try_into().unwrap()));
    }
    (m, d, v)
}

fn read_incr_i64(path: &str) -> (usize, usize, Vec<i64>) {
    let mut f = File::open(path).expect("open");
    let mut buf = Vec::new();
    f.read_to_end(&mut buf).unwrap();
    let m = u64::from_le_bytes(buf[0..8].try_into().unwrap()) as usize;
    let d = u64::from_le_bytes(buf[8..16].try_into().unwrap()) as usize;
    let mut v = Vec::with_capacity(m * d);
    for i in 0..m * d {
        let o = 16 + 8 * i;
        v.push(i64::from_le_bytes(buf[o..o + 8].try_into().unwrap()));
    }
    (m, d, v)
}

fn offsets(d: usize, n: usize) -> Vec<usize> {
    let mut o = vec![0usize; n + 2];
    let mut p = 1usize;
    for k in 0..=n {
        o[k + 1] = o[k] + p;
        p *= d;
    }
    o
}

// ------------------------------------------------------------------ f64 Horner
fn horner_f64(s: &mut [f64], off: &[usize], d: usize, n: usize, delta: &[f64], ba: &mut Vec<f64>, bb: &mut Vec<f64>) {
    for k in (1..=n).rev() {
        let inv = 1.0 / k as f64;
        for a in 0..d {
            ba[a] = s[0] * delta[a] * inv;
        }
        let mut len = d;
        for j in 1..k {
            let c = 1.0 / (k - j) as f64;
            let sj = off[j];
            for x in 0..len {
                let v = (ba[x] + s[sj + x]) * c;
                let base = x * d;
                for a in 0..d {
                    bb[base + a] = v * delta[a];
                }
            }
            len *= d;
            std::mem::swap(ba, bb);
        }
        let sk = off[k];
        for x in 0..len {
            s[sk + x] += ba[x];
        }
    }
}

fn horner_f32(s: &mut [f32], off: &[usize], d: usize, n: usize, delta: &[f32], ba: &mut Vec<f32>, bb: &mut Vec<f32>) {
    for k in (1..=n).rev() {
        let inv = 1.0f32 / k as f32;
        for a in 0..d {
            ba[a] = s[0] * delta[a] * inv;
        }
        let mut len = d;
        for j in 1..k {
            let c = 1.0f32 / (k - j) as f32;
            let sj = off[j];
            for x in 0..len {
                let v = (ba[x] + s[sj + x]) * c;
                let base = x * d;
                for a in 0..d {
                    bb[base + a] = v * delta[a];
                }
            }
            len *= d;
            std::mem::swap(ba, bb);
        }
        let sk = off[k];
        for x in 0..len {
            s[sk + x] += ba[x];
        }
    }
}

// ------------------------------------------------------------------ mod p (k!-ölçekli)
fn binom(n: usize, k: usize) -> u64 {
    let mut r: u64 = 1;
    for i in 0..k {
        r = r * (n - i) as u64 / (i + 1) as u64;
    }
    r
}

fn update_modp(t: &mut [u64], off: &[usize], d: usize, n: usize, delta: &[u64], p: u64, pw: &mut Vec<Vec<u64>>) {
    // pw[i] = Δ^{⊗i} mod p
    pw[0][0] = 1;
    let mut len = 1usize;
    for i in 1..=n {
        let (lo, hi) = pw.split_at_mut(i);
        let prev = &lo[i - 1];
        let cur = &mut hi[0];
        for x in 0..len {
            for a in 0..d {
                cur[x * d + a] = (prev[x] * delta[a]) % p;
            }
        }
        len *= d;
    }
    for k in (1..=n).rev() {
        let sk = off[k];
        for i in 1..=k {
            let c = binom(k, i) % p;
            let lo = off[k - i];
            let nlo = off[k - i + 1] - lo;
            let wi = &pw[i];
            let nw = wi.len().min(d.pow(i as u32));
            for x in 0..nlo {
                let tx = t[lo + x];
                if tx == 0 {
                    continue;
                }
                let cx = (tx * c) % p;
                let base = sk + x * nw;
                for y in 0..nw {
                    t[base + y] = (t[base + y] + cx * wi[y] % p) % p;
                }
            }
        }
    }
}

fn write_f64(path: &str, v: &[f64]) {
    let mut f = File::create(path).unwrap();
    for x in v {
        f.write_all(&x.to_le_bytes()).unwrap();
    }
}

fn write_u64(path: &str, v: &[u64]) {
    let mut f = File::create(path).unwrap();
    for x in v {
        f.write_all(&x.to_le_bytes()).unwrap();
    }
}

fn chen_mul(a: &[f64], b: &[f64], c: &mut [f64], off: &[usize], d: usize, n: usize) {
    for k in 0..=n {
        let ck = off[k];
        for x in 0..(off[k + 1] - ck) {
            c[ck + x] = 0.0;
        }
        for i in 0..=k {
            let ai = off[i];
            let na = off[i + 1] - ai;
            let bj = off[k - i];
            let nb = off[k - i + 1] - bj;
            for x in 0..na {
                let av = a[ai + x];
                if av == 0.0 {
                    continue;
                }
                let base = ck + x * nb;
                for y in 0..nb {
                    c[base + y] += av * b[bj + y];
                }
            }
        }
    }
    let _ = d;
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let cmd = args[1].as_str();
    match cmd {
        "fold" | "fold32" => {
            let (m, d, v) = read_incr_f64(&args[2]);
            let n: usize = args[3].parse().unwrap();
            let a: usize = args[4].parse().unwrap();
            let b: usize = args[5].parse::<usize>().unwrap().min(m);
            let off = offsets(d, n);
            let size = off[n + 1];
            let maxl = d.pow(n as u32);
            let t0 = Instant::now();
            let out: Vec<f64>;
            if cmd == "fold" {
                let mut s = vec![0.0f64; size];
                s[0] = 1.0;
                let mut ba = vec![0.0f64; maxl];
                let mut bb = vec![0.0f64; maxl];
                for i in a..b {
                    horner_f64(&mut s, &off, d, n, &v[i * d..(i + 1) * d], &mut ba, &mut bb);
                }
                out = s;
            } else {
                let mut s = vec![0.0f32; size];
                s[0] = 1.0;
                let mut ba = vec![0.0f32; maxl];
                let mut bb = vec![0.0f32; maxl];
                let mut dl = vec![0.0f32; d];
                for i in a..b {
                    for c in 0..d {
                        dl[c] = v[i * d + c] as f32;
                    }
                    horner_f32(&mut s, &off, d, n, &dl, &mut ba, &mut bb);
                }
                out = s.iter().map(|x| *x as f64).collect();
            }
            let secs = t0.elapsed().as_secs_f64();
            write_f64(&args[6], &out);
            println!("{{\"cmd\":\"{}\",\"segments\":{},\"d\":{},\"N\":{},\"secs\":{},\"ns_per_segment\":{},\"state_bytes\":{}}}",
                     cmd, b - a, d, n, secs, secs * 1e9 / ((b - a).max(1) as f64), size * if cmd == "fold" { 8 } else { 4 });
        }
        "foldmodp" => {
            let (m, d, v) = read_incr_i64(&args[2]);
            let n: usize = args[3].parse().unwrap();
            let p: u64 = args[4].parse().unwrap();
            let a: usize = args[5].parse().unwrap();
            let b: usize = args[6].parse::<usize>().unwrap().min(m);
            let off = offsets(d, n);
            let mut t = vec![0u64; off[n + 1]];
            t[0] = 1;
            let mut pw: Vec<Vec<u64>> = (0..=n).map(|i| vec![0u64; d.pow(i as u32)]).collect();
            let mut dl = vec![0u64; d];
            let t0 = Instant::now();
            for i in a..b {
                for c in 0..d {
                    let x = v[i * d + c];
                    dl[c] = (((x % p as i64) + p as i64) % p as i64) as u64;
                }
                update_modp(&mut t, &off, d, n, &dl, p, &mut pw);
            }
            let secs = t0.elapsed().as_secs_f64();
            write_u64(&args[7], &t);
            println!("{{\"cmd\":\"foldmodp\",\"segments\":{},\"secs\":{},\"ns_per_segment\":{}}}", b - a, secs, secs * 1e9 / ((b - a).max(1) as f64));
        }
        "chenbench" => {
            let d: usize = args[2].parse().unwrap();
            let n: usize = args[3].parse().unwrap();
            let reps: usize = args[4].parse().unwrap();
            let off = offsets(d, n);
            let size = off[n + 1];
            let mut a = vec![0.0f64; size];
            let mut b = vec![0.0f64; size];
            let mut c = vec![0.0f64; size];
            let mut seed: u64 = 12345;
            for i in 0..size {
                seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                a[i] = ((seed >> 11) as f64) / (1u64 << 53) as f64;
                seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                b[i] = ((seed >> 11) as f64) / (1u64 << 53) as f64;
            }
            a[0] = 1.0;
            b[0] = 1.0;
            let t0 = Instant::now();
            let mut acc = 0.0;
            for _ in 0..reps {
                chen_mul(&a, &b, &mut c, &off, d, n);
                acc += c[size - 1];
                a[1] += 1e-12;
            }
            let secs = t0.elapsed().as_secs_f64();
            println!("{{\"cmd\":\"chenbench\",\"d\":{},\"N\":{},\"ns_per_mul\":{},\"chk\":{}}}", d, n, secs * 1e9 / reps as f64, acc);
        }
        "latency" => {
            let (m, d, v) = read_incr_f64(&args[2]);
            let n: usize = args[3].parse().unwrap();
            let reps: usize = args[4].parse::<usize>().unwrap().min(m);
            let off = offsets(d, n);
            let maxl = d.pow(n as u32);
            let mut s = vec![0.0f64; off[n + 1]];
            s[0] = 1.0;
            let mut ba = vec![0.0f64; maxl];
            let mut bb = vec![0.0f64; maxl];
            let mut lat: Vec<f64> = Vec::with_capacity(reps / 64 + 1);
            // 64 güncellemelik gruplar halinde ölç (Instant çözünürlüğü için)
            let mut i = 0;
            while i + 64 <= reps {
                let t0 = Instant::now();
                for j in i..i + 64 {
                    horner_f64(&mut s, &off, d, n, &v[j * d..(j + 1) * d], &mut ba, &mut bb);
                }
                lat.push(t0.elapsed().as_secs_f64() * 1e9 / 64.0);
                i += 64;
            }
            lat.sort_by(|x, y| x.partial_cmp(y).unwrap());
            let q = |f: f64| lat[((lat.len() as f64 - 1.0) * f) as usize];
            println!("{{\"cmd\":\"latency\",\"d\":{},\"N\":{},\"p50_ns\":{},\"p99_ns\":{},\"max_ns\":{},\"chk\":{}}}", d, n, q(0.5), q(0.99), q(1.0), s[off[n]]);
        }
        _ => panic!("bilinmeyen komut"),
    }
}
