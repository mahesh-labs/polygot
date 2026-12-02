export const DEFAULT_APP_ICON_ID = 'polygot';

// Blank-center Polygot folded-P badge shell (256x256 quantized RGBA PNG) so custom
// language/symbol icons keep the exact same Polygot gradient, lavender ring, and 3D fold.
const POLYGOT_SHELL_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAMAAABrrFhUAAABgFBMVEUrJJxrZ9prmeobGHVmY9snIJNgO69jAGOMctv/f/8AADclHpBPR7VHQrddWMyBfuOSkOf/AAD//wAfGIpDPrZNSrpJQ7lYWMdVqqqqVaqKkOj/f38AAAA6NdP9/fw9O+J3d+k0La6EhOtubOc5MrJAPeTo5+7Hxui4tucyLc6op+aXluZLR9IqJJfX1+t+fvxZVtZpZtRAPNgAAP+qqv////+Kh9KZltVLRbeAfuiGheiHhumIh+l4ddCHhuhVVf+GheaqqNthXteIh+cBAH5CO7CgnuWHhuRHReIAAKrAvugqI5ZVVaqBfdNVAKorJZd/f3+Ih9kqJJUqJJYqJJhZV+B/f78lHo4qJJZaVbx6etl+feOAfuSqVf99euJ3ded7d9x7eeR8eeOJe9q2tN4rJpJhXuDg3+0AAFFhXL19e+KqqqoA//8oHpExLuBrbdN5d96AfuKAfeWLiN6UlNWhntYiGot6d96IeOeBfuSWlu3/AP9lYL5va9p/gOqFf+RBadUAAAAAgHRSTlMVnwoizKIcAhMCDM0plGmtXgEBSNNW1hcDAy4CAP////7+/v7+/////////v78/wP+/v8BAwH///77cLTO/5MDL//+SQP+/xb/A/9JA/8DbAIULbPN/wT7mP8TLXwDl8grrXMT/xb//wn/TgMBGP8TcYvOLAn/c1gTTQ8B/2/9LEY5k3YAABe7SURBVHja7Z0Hf9tGmocRO3Xb7e71O4AECBIkJAqFIClSJFUoKXJsKZaLHMsta8cl9XY3l5695KvfoM8MBsAMMICUXc4vRY0k/s+8bQoGgvgP3oQVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAamjMaHe8M3TYSHa953+3snI6cv28AzsgcDk8zRTrmvaFZK4e6AJwOh2bw5c7Rd/v7+1vbW9uzoG1vge/293fN74I/cUH9/QBwzED7m0e7+1uz2byV2uYzF8TRcUDBdH75AE598aYrPUM5zmELmIMPYfRLBmDecy//we7WNrV2iML2lgfBiXznFwbAHLoG/PN+EfEQhIfue1XIoCIAI890d7dmrdJttrXr2cHoFwTAdDvsIQ/1MAOzkpgoVND54D9H/NSHDFxfqMAMeAMYXQHmurvdqqBt7/+5gmggcLf9o615q6I23zoK/OtyAnAv7Up18v20sMsZgcBVPpPty3Bj8AS+CHgBGFHLl1X1zLoGWqfTDFqn435/ZqkqFQkPwehSAXB2aOTL6sszoDsUHTeIBvj6TJWnFAh2nMsDACQ+cztP/FkgvZPSrrn/CUziWt9S5VwEw0sC4NQUb21li792LdTeDHuaACI2Dd8WrEwGWyaXUFAeALD+/YzIL3s9D/Vu7PhE/fGvwBeZhjDfF8XHFw4AlKe7syz1sJ4OQXgzYQHe3zSj1/TTGcx2veB7kQBA929lWL4vONIFSSM13DDClw7O1FQ/8C7hwgAAH0ztfvXMt/yE4TdhwR3MInADCV+WagaljUCopvu9zsfFB9aNWH8OgPgtBmcpCLb+WMoIigNwhuLRLN32O2QAHZrWJEXGptQne8LsqExNUBgAmN4mB3/5LIz6nezOpQGA8JNSEIB04Jh1A9gRTaL5y1Y/invJhtBIzYcQCFS/awVySk2wUy+Aeynmr6ZJx9RC4RGyDzRCwNqD/3QABWJ5BNxgWCeAobhLMn+132zSAYAFhubQQX/bQdR3pNAKyAjmu+Jjpy4AwOH2SdZ/LVc9rBJLjs3IMzoxj0C9lwUiFCnRcEssNGcoFCr+SO5/1mwyAMDiRBw34eTRacIEJLe5RgC+IoWC7T+IZh0AwIdsF7J+TH0HKxDCH8YR0vs+NH24ud9bBALHBQgI7PqvbBfq/mAIGJt8Ew/znahYiv9+ABB0Op7ruz0/8OQ3U4xgZrITEJj130qGf7nf7DQ5tQ5uMU1Xv+RnQcgSAIJlMhTeYk6HArP+ZPhXpWZ1TXKtxbeAphR8IQUgkkYwP2IlIJTWL581q9QvAS9A/N+3hsAMEulg/lA8rg4AUT9H80+o92LmAPwjYVEw+mpJKAiGVQEg6Qfmz1c/XgFKrn4/9yXbwMsGUzwOmNUAMJ2vEvqtJu/+TwAI8540IDLAA8FPjAToAYyc4xlBf6VNCuqfZtDfZDOQk5HQ5A8AbNTYTrp/xW3gDgIkD0NTSm94KJxdcUbcATwWt9fr1u8PAPwCqDlwWwoBG68J/e0pPAEME/V/leE/HAAPwlDnO0AqgCQB6lQg0OpHx39y5f2P2HxiNJBoy5aMjQ2HPAGA2d+69UudZpQCAvXpBuDZAEpgV/yMH4DRCC0A5Dr8v9McNLGqJ7MhBEBpQJkKBLr539k6rr9TsQE0oxGQFwMG+RwQAnJrfoVqCV2gC4C16wcFZhD1BxJtU1EvoAuEFABGWABotSq3/9DjBwMG/ZIkowT2aQgIFHs//AAQbGUB/1jV27/7b9j99AgGLoFwzw1g8TNFGBAoHABUQPBuHkvqNGtpEkXwT4wL4CudDY+d0gB23AoAfle+0x9Sxi/oM0BMAL7UKagGdsoCGI2O5jCAliw1a+1/xmYhnQWqAbMkgB3UAeooAML+L4ZARZ3gXt5iQQ6AY9wBrEpqfo4mMIDDQKv1KM8JhJwMgDkAvwDwP6DpyYaqCX7QLBoGWvkFYQ4A8feoAwwK69WlQb9vLe2gLbx2MnYbuMxxa91t7+757XkXtOt7e+vjE9vqAxDFw8BsVAKA6fywjhhAsQCgS/3lyWbX0DStwd40rbt3Yg10vVAYcMuhneIAsAj4UsrNXgT11rhnNEo2zdiz+/TVAGICP5hFAXiD4J+yMmAuB6l/0tUafBpgQOkLFmIC2cVAFoDT09l6KQeQrDVe6v3WPRnolIOC+LLn5mhUCACoAdfLZADdWmtwb8aYBgGcCdx60CwEYGQiBsBYAun99UYlzVhQOIKNOMFRxh4qgXYQwFQCgTXtk1eNqlrP0vPLITgOZplAOoAREgHSxwDEn/d7jSrbmDEOZpiAQBsBrKzRO27+ttGotnVzjQCJgxkmIKQXgYgBhBFQIhXs2E/1k0blTVvoLCbwkegwAhiJ/4XWgEFHS4ThCs5k3KijberUJpC1TCBQzQNBKVCSoIWLppTkIq036ml7DIOi+X+M2ACArQDIKKCPLtlE4qM9XLH9bzbqaj2GIUHqBKmQMROOGwC+SyOYuocDYUcfNxqXhAASBWZpYVBIy4HwPACYByVMUoSmH89pSB1p0WhcGgLI5NjDFAJC+lIA9PpwcxLCoBk5QPhVR7K0WgE09nRaE0gLgwJNCDwLFyibEgwgDAJxKhh0yyp61d3bHJ8sFv6kycl4r2dkMh3rdOVga/7AYXGBH+aJEBgFfGi/KrR46zlAqQBo9DYX54dtBWvtyWKzlw7B1qlGBFPgA0NqAEOkCsSLoGDhJsgG8QT+oLksXtf0xstDXy/evJ9OFmkMjD7dzAhYKhxRAxihM0H9ppQIAk1o22ZUFBQcAGjPFxOidoTCZGwwhwF1CvnALWoXcLz9gFAIbEIVHxQOJDQeFswAvcVhQnxgCwr6s/aJwegESBj8megDAvl+EDwHRmmPuF0zMIgCEdDYPEfU4/6PYWmPCY5gDOjCINkHBAoPkCJrxyXDLPRFgemdw0ikklBPoqBMekyZAKoGW/O3qWPAvXkrdh4V7uxo84bUxKCwRwBjAcvPAABDUJRkqan1aQYE0ylxoVBImQyOX2cRF2aaia1bFmPkA70P9Wya+qQVKLZGPzAcyHm1kEC6JW4L8wCaJTnGQdDmJN3zc93AoDcBOA/MSEFAyFsOUWmXI1hCYPcTtFNpWjv2lwSB9CgA5YHW9IH4OQUAxw0BcA6gMgAmDxhjCa5NByB6lXKu0SYCpBbaJ+wdFHJCgEy7IEU/DO6eI9ZP1/9oYaDY2HumT5CpOUFAyJkKkGk36FDngD28vlGKEMAiTo/KB2aEmUGBuCcEToKUi/MGbfBXiuhv4wTaBmUY7MOTAmYyDBKC4BAKAT9ZlAbQp5sIWFMJNS+TDaQ4QWo9jCRCwqyIkCwDbxUJAVQDQaOlWqX0QwyULuWQKCcICDm7ggZ0HqDbVN2vypPS+gMCClp5G+ldgwwH8i0AjYG0VQDFQKA7fanKdln9kQ0oaBTQUn3VQlbKRQoLQGMgJYC8LKi9q4LGEQCeCFITYR9eKU9GQUIQnEEjIdoYmFcIdxeufHlqK+X1K8QwmD4egPeOJsdDQiIGfjQvEAOzAQTdD2xwyQNA4AMTja4SUDPXR5IA/rfFG4DX/d5lwAAUpawJdOmioJ2ZBoTsQnjAAcCaHernBsB7F+VrulLIykwDQuZYmHoomA7AaJ2F8sGNPHEMUEo17x1OUAAUURAUw3lZwM2CU44AelH3e7c4cwWARkGLBsCXt/DhQNIFtiEPWJYEoK2/hLq/1VqPACgcAPyNGcB0+hGeB4XEbMAMAmCVA9BdvIS7nzeAc/bRQDIPZgPolwIQm38gf71KC7Ap8+BOTiF0NOcFYN1K6H93wQmAkowBdAA+xU/YEPAy4KjFB4BxEuqfhvLX19cCAEr5lhgOLYuNB6sC0LVfIv2/zhuAgg8GLCoAT2oC0LPR8Ofrf5evBfTQ4aBOMyB+lAvgFg8Aa0sk+wfqQfMB8DGAQ4OuEEJKwTwXOC1WCWMA4vCH6e+dcATwCRpzDiUeALAd0sUArC+j2h/VzxcAanTdNhWARzUAWFcT7u/LBwDG3ABgM0KN5/plAeD2v0wwfwhAm4cB2NRr5PUCWEtG/0B/r8cVALYSYytcAJgoAPYsAMpfOU1/r3edFwC8CspaIGYCAGbESgEwFsjYB5Xf63U5AcBzYGYMZATwoAwAraWmd38MgEMIxJciNxVeAEpVgmvo2CeO/nwBJNZGwUggA8CytrFAl9z9kX4+LkDaJ2S0s/bNQwD+mgvALAGghXh/Un8EoNyMqLKX3HGjUAJ4xmYBbDNCvegMl5T+v84DgDJJbsbRzikBTPPmA8pMiWktyPvB0DfR/aCVBzDZJCzE7ym0LvA9GwCbBUBPbqVFf7cE6MIAClJo23ukfQjaMgsA25wgOivMNC2+joz8Uf2+/G53E7MA9+vDuE3S27m9GO+lbEMBBtCm2zM+PcqbFXbPDSwGwMiMfn4zPADeTQD2yeYe+IF7qgJVy1p6tOgBPGADwLI0toZ3f7L/XQCKcngOupLnrTUeVbo66Eszb2HkP8XfI3eM0wL4GnjAOtn8o/53ARzaX/O+rdY4zNSPAPgn8cecpbHTYrsE9U0j7P409/cAGBXcVGxnOkBOHZQA8Dm6P4B+g0S3lWP+QH4lt5TtZTtA3i4pwi6xInlQH/fy9FcjHwwD29kAkBj4feI8EcImqSJ5UB+vZYb/quT7GaBNe6YMKANOKXaJFYiCHoBk91+vWL4fALIBQDFwOv8of5OUCfbIFAOQbv7V3U4aVJaZx4kgSSB/q6yDLo9atPsE1y5C/2Zu/6Mx8BHFTlEsClIGAd1ew/THxU+Fdw7n9z9+w8BOPoB7RWpBYAH42Lfy7g/1ZwOw4PNk/pSIgQQAn4GJYeYgEAKoU384sMoGAIWA6Zdvi3+kcYFbBeZEFr2a3b8Rj6ypQ8AT8R2am6YKBQEXQJ36NZtOPxICngH/prlhokAloAMAybFPdfq7Ezr9eAgw6W6bQyoBixHA9Rr0b7Yp9SPzgV9+Rnvr7Fdz1uEAAJAs/ivr/k+giTX6sxUJQ8H0m6dZfUBfXMeq38r0a8hdhxK9B4AZ4SH97fOMPqAvuvjYtyL5yD23udelwiGAeJ5W6gEKbHlAP+licx+VBIBXiPw20+miIAmaDEdoMPqACwCWD/TzJ9AdTxQm/RQekHqICgxgSQcA1s/fAYyv/4bectqmOWAX9oAHxBPlUo7R+Wo+ZRoPAACYAXB1/O6mfagwy0fnQsgekALgM9QHLIr5gC6in+UI5cwpf83oje1JO3nGjMRoAGA2bMh2lJbMEgb1sYE4gEYrXQtkglf1nvd6z/eitrk5Xiw+mRy2SefrsB+w/CXjYWqjGVMYhAEYuAFoWd0MzHtxPkldKSSeKkR7Oy9aBR2zHaeHhEGbHoARzv2j61lkp9B6C5J55zSpwAnbMttpcsAHfpjLDCYQAXD1B2aNe3MCgbZ53mbUTi8fGwc9TTtdWkh9ssI2iwn4AAy/aYHhaxgBNOy5NV2F8tGjhaffMp4oiQ8J80zABWBA+rWE3+Pdv1etfMwAZDPtWFkh42h9BhOAAeDySc5v2BXLxwzgWerBwhkAWEwAAIgNQINjv+f7GuYKe4cKm3I28UkD+I4dgHu09pTaBPSxFhlA4OyecK2Bb3FwmZxQdb/kd3qbXXzicPEnBU6W9vZNU5uAEgGAU1/U/VocA7WG8YnCx8ppawAwF1bgbHHPBGTachACEKe7oOO12Avc/3UnSoqZ85OP1gDTJ4VOl0+YgEXjAoGxR2avaVAUcH/zvK1U2vWEYWCWAWQ/YuO/ERPIcgIYANT7GlYCaWA1R6laPLgaegPIe8gKHAaz4mDkArB62BqCtLCptKvXj0ZAWX7bMQs/ZuevUzoTCAFoSNwPAURZIalfqqIt6Q0g70FLqAmogxwASe0aVBHUpR8dBckPnMIA3IkROifwAbwiANDioRGuX6qooRHwL+Ko+LPGzB+PEACpmYAIIMoEfvz7uib9aAnw4YO3SgAA3vO9TJMJwC0MhvYK7XkNjn5atJpftX7MAb7Ned5eDgDnWHwqU5RDykIzoqoHrYD8mrg2/VgGeJr3yEkh/6HbMoUT6FZYAuJ5ILydjn1Om0cAIC4Isz109Yr4iMYJ2j2o7gnHgMGkJ/h/ty796CAQRMCdsk+d/dz86ikFAeVEM+DAHwHwvjUmNenHAsCHD3Ifvy1QPHn+gUwRBgbdsOrRwp6PhkOYfqku/cAB3hHLP3rbFJ+hb0usBoKbmYPKDx4SNF6d16QfDwDP8h87TAPAeYxlAuJiYTu+mU9rIKUgNv6vT//Tr44/5/L0+VPnI5kiFShjDZ70DT2iW5f9YxUQRQagBQDe5yH23qQDO8DpZlo89tV8Q8Cn/yrUjyUAUAI9FjkBAH/1LJ+Ae7hVr9GIayHvNB2lJv06rv8JlX5KAF4YUPOSobu+Zz+HJsR6dl3p39UPX58qf/hdbgZkAAAWS80P4U9QSTbg3xA4sd374Z7vgVVtpabyN9H/KmUAoAfghwEaAu3UpV2pxv6XP6VzAHoAIKPSEqh6xpvC/2XSptiSAMA7fopjJkbCi9evyk+PHzvcAQACz3ACpPO7atcvofbvBkDTGYn8ATg75hNZRRqxIqpXvacfvSiwH8wUKwAgOs7oKf5h5C109al374jA9f+JYghQCIBofu4mQ/TjUh+IXod4SR+oCf3fUgdAZgDu0DhBQO3r0kU1vZ/U/xcm/YwAAIE/JwjIF0cAjP+T+nfECgGQCVjSxSDAw18B/cwASARAIBjol8D8gf7XUnYDcgTgEng9+cn1u0HC/MFlvCbuOJUDAAT+nUDArtUNdDD7kZAv/x9YzRSrBwAI/Oa15Mer/RoRJM2/oP5CAACBXxEI1BYJ9MFSJuofFtBSCIBbaSYJ1JQOdMlSSZ/9O9b4XwaAeDASf0eyQrtqP9Clvp2UD/LQb4rpLwpAdN4R/5XYEXZf16vMfbZM0v/6m2z1X3kAovim+ObrpGupEIE+sIjy5dcOmPN/eQBgzungdbk+BDqQT7A5N//8ViysvwwA8KG/+q1NvCT+sQD4fop82boJYpJ4EQDcj71JNEreCID8JfFzAJN/EximPzgDcNcLrv6LSr4y2bYGXBgAd7LsFPmy9cbHxc2/PADXDT6+b6VdnWcGeln1ru0TPwCQn3wjiu+LFwlA/FgUv2mTjcBjsOxLhe3AU5/S+V73370q/nggXiwAEWxDvHqnn4bAt4MBuyHo2eq9R/e9cSC+V/byywMQwUUcfNO25AwEIB70fU20PS/1+0s1XT2QP7n7z579XQIA4sEfROHOoZ1+uSGEQR4F77cD0PPuKzLeTu1vvPFC/NgRLwcA1wjEbzYmWQh8CKpteRhcpXjzhrl9a5kj3pVvKb++UTb68QXglgS339hIDwUwBYDBBiCsPtTAt0C5DynnHcCTazduCly6nyMAzwhu/FqZ5CKIOeCN6oWu/Pu3OXU/VwDiwY+icHMD7A+gk1KkAd9XNu4A63/PES8fAM8IXtzf2Di01CoQgDA6UTbu3hyJzgG/a+YKwENw+/4HG+2+ytsMPNsH8gWxfO6vEIDXObeBFWxMeJqBrC4nG4H89/leMG8AIBSECNp9mwsDt4JoVyS/CgAQAp+BXK7v7b6rHoS+qxXIrwaAj+CLm3c9BsAXChqC7Fq+p/7uzdsiZ9+vFgBA4HaWbwauIVgqmyW4f7zsH/ovv3MDXOXBe9VcaFUAQDh0Eby4cWcjgDCx/Eovv0RSQcE8CcRv3PE6//2Dqi6zOgCBJ4i3b97xfOEDj4I7zokLQawuVF3pfXCsiv/XoXrnvQqvsVIA7rU7nh3cv+v35wcehjZ4lIRb/bsDgOXS/6I/AUcGtcM/cf3+/g3v4qrr/DoAeK7gKbh9M4TgiQxlkn90F3T91fi1v2wAnh34Om7fCNwhowHtN24HcfSghmurBQAs560vAIb7d+4khd+5D6R/8VaN4msF4MuKR3EvAIi4vfjiRWwutYmvHUAwWng/RaH7C6fuy6kfQLTt9OC9uDmOc0HXcWEALktbAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAfhHbP8PS+Nog3LCKgEAAAAASUVORK5CYII=';

export const APP_ICON_PRESETS = [
  {
    id: 'polygot',
    glyph: 'A文',
    label: 'Polygot',
    isDefault: true,
    customImage: './assets/icons/polygot-icon.svg',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 74,
    bubbleY: 254
  },
  {
    id: 'ml',
    glyph: 'അ',
    label: 'Malayalam',
    fontFamily: "'Noto Sans Malayalam', 'Manjari', 'Noto Sans', sans-serif",
    bubbleFontSize: 66,
    bubbleY: 250
  },
  {
    id: 'en',
    glyph: 'A',
    label: 'English',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 88,
    bubbleY: 260
  },
  {
    id: 'ta',
    glyph: 'அ',
    label: 'Tamil',
    fontFamily: "'Noto Sans Tamil', 'Noto Sans', sans-serif",
    bubbleFontSize: 74,
    bubbleY: 254
  },
  {
    id: 'kn',
    glyph: 'ಅ',
    label: 'Kannada',
    fontFamily: "'Noto Sans Kannada', 'Noto Sans', sans-serif",
    bubbleFontSize: 78,
    bubbleY: 252
  },
  {
    id: 'te',
    glyph: 'అ',
    label: 'Telugu',
    fontFamily: "'Noto Sans Telugu', 'Noto Sans', sans-serif",
    bubbleFontSize: 78,
    bubbleY: 252
  },
  {
    id: 'hi',
    glyph: 'अ',
    label: 'Hindi',
    fontFamily: "'Noto Sans Devanagari', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 256
  },
  {
    id: 'ja',
    glyph: 'あ',
    label: 'Japanese',
    fontFamily: "'Noto Sans CJK JP', 'Hiragino Kaku Gothic ProN', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 258
  },
  {
    id: 'zh',
    glyph: '中',
    label: 'Chinese',
    fontFamily: "'Noto Sans CJK SC', 'PingFang SC', 'Noto Sans', sans-serif",
    bubbleFontSize: 84,
    bubbleY: 258
  },
  {
    id: 'ko',
    glyph: '한',
    label: 'Korean',
    fontFamily: "'Noto Sans CJK KR', 'Apple SD Gothic Neo', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 258
  },
  {
    id: 'ar',
    glyph: 'ع',
    label: 'Arabic',
    fontFamily: "'Noto Sans Arabic', 'Noto Sans', sans-serif",
    bubbleFontSize: 80,
    bubbleY: 242
  },
  {
    id: 'es',
    glyph: 'Ñ',
    label: 'Spanish',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 262
  },
  {
    id: 'fr',
    glyph: 'É',
    label: 'French',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 262
  },
  {
    id: 'ru',
    glyph: 'Я',
    label: 'Russian',
    fontFamily: "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
    bubbleFontSize: 86,
    bubbleY: 260
  },
  {
    id: 'star',
    glyph: '★',
    label: 'Star',
    fontFamily: "'Noto Sans Symbols 2', 'Noto Sans Symbols', 'DejaVu Sans', sans-serif",
    bubbleFontSize: 90,
    bubbleY: 260
  },
  {
    id: 'diamond',
    glyph: '◆',
    label: 'Diamond',
    fontFamily: "'Noto Sans Symbols 2', 'Noto Sans Symbols', 'DejaVu Sans', sans-serif",
    bubbleFontSize: 88,
    bubbleY: 256
  },
  {
    id: 'triangle',
    glyph: '▲',
    label: 'Triangle',
    fontFamily: "'Noto Sans Symbols 2', 'Noto Sans Symbols', 'DejaVu Sans', sans-serif",
    bubbleFontSize: 82,
    bubbleY: 254
  }
];

const iconUrlCache = new Map();

function getBubbleMetrics(preset) {
  const fSize = Number(preset?.bubbleFontSize) || Math.round((Number(preset?.fontSize) || 220) * 0.36);
  const bY = Number(preset?.bubbleY) || 256;
  return { fontSize: fSize, y: bY, x: 298 };
}

export function syncLanguageAppIcons(languages = []) {
  if (!Array.isArray(languages) || !languages.length) return APP_ICON_PRESETS;
  const symbolIds = new Set(['star', 'diamond', 'triangle']);
  let insertIdx = APP_ICON_PRESETS.findIndex((p) => symbolIds.has(p.id));
  if (insertIdx < 0) insertIdx = APP_ICON_PRESETS.length;

  languages.forEach((lang) => {
    const code = String(lang?.code || '').trim();
    const ic = lang?.icon;
    if (!code || !ic?.glyph) return;
    const existing = APP_ICON_PRESETS.find((p) => p.id === code);
    if (existing) {
      existing.glyph = ic.glyph;
      existing.label = lang.name || existing.label;
      if (ic.fontFamily) existing.fontFamily = ic.fontFamily;
      if (ic.bubbleFontSize) existing.bubbleFontSize = Number(ic.bubbleFontSize);
      if (ic.bubbleY) existing.bubbleY = Number(ic.bubbleY);
      iconUrlCache.delete(code);
    } else {
      APP_ICON_PRESETS.splice(insertIdx, 0, {
        id: code,
        glyph: ic.glyph,
        label: lang.name || code.toUpperCase(),
        fontFamily: ic.fontFamily || "'Fredoka', 'Nunito', 'Noto Sans', sans-serif",
        bubbleFontSize: Number(ic.bubbleFontSize) || Math.round((Number(ic.fontSize) || 220) * 0.36),
        bubbleY: Number(ic.bubbleY) || 256
      });
      insertIdx += 1;
    }
  });
  return APP_ICON_PRESETS;
}

export function getAppIconPreset(idOrGlyph) {
  if (!idOrGlyph) return APP_ICON_PRESETS[0];
  const found = APP_ICON_PRESETS.find((p) => p.id === idOrGlyph || p.glyph === idOrGlyph);
  return found || APP_ICON_PRESETS[0];
}

export function findPresetByGlyph(glyph) {
  if (!glyph) return null;
  return APP_ICON_PRESETS.find((p) => p.glyph === glyph) || null;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildAppIconSvg(preset) {
  const p = preset || APP_ICON_PRESETS[0];
  const { fontSize, y, x } = getBubbleMetrics(p);
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
    `  <image href="${POLYGOT_SHELL_DATA_URL}" x="0" y="0" width="512" height="512" />`,
    `  <text x="${x}" y="${y}" text-anchor="middle" fill="#ffffff" font-family="${escapeXml(p.fontFamily)}" font-size="${fontSize}" font-weight="900">${escapeXml(p.glyph)}</text>`,
    '</svg>'
  ].join('\n');
}

export function getAppIconDataUrl(idOrGlyph) {
  const preset = getAppIconPreset(idOrGlyph);
  if (preset.id === DEFAULT_APP_ICON_ID) {
    return './assets/icons/polygot-icon.svg';
  }
  if (iconUrlCache.has(preset.id)) {
    return iconUrlCache.get(preset.id);
  }
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildAppIconSvg(preset))}`;
  iconUrlCache.set(preset.id, url);
  return url;
}

let cachedShellImgPromise = null;
function loadShellImage() {
  if (cachedShellImgPromise) return cachedShellImgPromise;
  cachedShellImgPromise = new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = POLYGOT_SHELL_DATA_URL;
  });
  return cachedShellImgPromise;
}

async function renderIconPngDataUrl(preset, size = 192) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const scale = size / 512;
    ctx.clearRect(0, 0, size, size);

    const shellImg = await loadShellImage();
    if (shellImg) {
      ctx.drawImage(shellImg, 0, 0, size, size);
    } else {
      ctx.beginPath();
      ctx.arc(256 * scale, 256 * scale, 224 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#eab308';
      ctx.fill();
      ctx.lineWidth = 26 * scale;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
    }

    const { fontSize, y, x } = getBubbleMetrics(preset);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `900 ${Math.round(fontSize * scale)}px ${preset.fontFamily}`;
    ctx.fillText(preset.glyph, x * scale, y * scale);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function applyDocumentAppIcon(idOrGlyph, { syncNative = false } = {}) {
  const preset = getAppIconPreset(idOrGlyph);
  if (typeof document !== 'undefined') {
    const svgHref = getAppIconDataUrl(preset.id);
    let svgLink = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    if (!svgLink) {
      svgLink = document.createElement('link');
      svgLink.rel = 'icon';
      svgLink.type = 'image/svg+xml';
      document.head.appendChild(svgLink);
    }
    svgLink.href = svgHref;

    const pngLink = document.querySelector('link[rel="icon"][type="image/png"]');
    const touchLink = document.querySelector('link[rel="apple-touch-icon"]');
    if (preset.id === DEFAULT_APP_ICON_ID) {
      if (pngLink) pngLink.href = './assets/icons/polygot-192.png';
      if (touchLink) touchLink.href = './assets/icons/polygot-192.png';
    } else {
      renderIconPngDataUrl(preset, 192).then((pngDataUrl) => {
        if (!pngDataUrl) return;
        if (pngLink) pngLink.href = pngDataUrl;
        if (touchLink) touchLink.href = pngDataUrl;
      });
    }
  }

  if (
    syncNative &&
    typeof window !== 'undefined' &&
    window.AndroidAppIcon &&
    typeof window.AndroidAppIcon.setAppIcon === 'function'
  ) {
    try {
      window.AndroidAppIcon.setAppIcon(preset.id);
    } catch {
      // Ignore native bridge error on unsupported launcher
    }
  }
  return preset;
}
