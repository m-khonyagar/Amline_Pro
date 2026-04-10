from pydantic import BaseModel, field_validator


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class OTPSendRequest(BaseModel):
    mobile: str

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        if not v.startswith("09") or len(v) != 11 or not v.isdigit():
            raise ValueError("شماره موبایل معتبر نیست")
        return v


class OTPVerifyRequest(BaseModel):
    mobile: str
    code: str

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        if not v.startswith("09") or len(v) != 11 or not v.isdigit():
            raise ValueError("شماره موبایل معتبر نیست")
        return v

    @field_validator("code")
    @classmethod
    def validate_code(cls, v: str) -> str:
        if not v.isdigit() or len(v) != 6:
            raise ValueError("کد OTP باید ۶ رقم باشد")
        return v


class OTPSendResponse(BaseModel):
    message: str
    expires_in: int
