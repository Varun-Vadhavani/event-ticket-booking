from pydantic import BaseModel, ConfigDict, EmailStr, Field

class UserCreate(BaseModel):
    """What a client may send to register. There is no role field on purpose."""

    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8)

class UserRead(BaseModel):
    """What we send back. It has no password or hash on purpose."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: str