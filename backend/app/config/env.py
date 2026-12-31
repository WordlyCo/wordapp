from typing import Optional
from urllib.parse import quote
from pydantic import Field
from pydantic_settings import BaseSettings


class Env(BaseSettings):
    # Either the whole address, or the parts that AWS keeps in Secrets Manager.
    database_url: Optional[str] = Field(default=None, env="DATABASE_URL")
    db_host: Optional[str] = None
    db_user: str = ""
    db_password: str = ""
    db_name: str = "wordapp"
    photos_bucket: Optional[str] = None
    env: str = Field(default="development", env="ENV")
    openai_api_key: str = Field(default="", env="OPENAI_API_KEY")
    openai_model: str = "gpt-6-luna"
    # Sentences one player can have scored each day, to cap the OpenAI bill.
    daily_sentence_limit: int = 10
    cognito_user_pool_id: Optional[str] = Field(
        default=None, env="COGNITO_USER_POOL_ID"
    )
    cognito_client_id: str = Field(default="", env="COGNITO_CLIENT_ID")
    admin_api_key: Optional[str] = Field(default=None, env="ADMIN_API_KEY")
    allowed_hosts: str = Field(default="", env="ALLOWED_HOSTS")
    allowed_origins: str = Field(default="", env="ALLOWED_ORIGINS")

    class Config:
        env_file = ".env"
        case_sensitive = False
        extra = "allow"

    def is_development(self) -> bool:
        return self.env.lower() == "development"

    def is_production(self) -> bool:
        return self.env.lower() == "production"

    def get_cognito_issuer(self) -> Optional[str]:
        """Pool IDs start with their region, e.g. us-east-1_AbCdEf123."""
        if not self.cognito_user_pool_id:
            return None
        region = self.cognito_user_pool_id.split("_")[0]
        return f"https://cognito-idp.{region}.amazonaws.com/{self.cognito_user_pool_id}"

    def get_cognito_jwks_url(self) -> Optional[str]:
        issuer = self.get_cognito_issuer()
        return f"{issuer}/.well-known/jwks.json" if issuer else None

    def get_cognito_client_ids(self) -> list[str]:
        return [c.strip() for c in self.cognito_client_id.split(",") if c.strip()]

    def get_allowed_hosts(self) -> list[str]:
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]

    def get_allowed_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.allowed_origins.split(",")
            if origin.strip()
        ]

    def model_post_init(self, _context) -> None:
        if not self.database_url and self.db_host:
            user = quote(self.db_user, safe="")
            password = quote(self.db_password, safe="")
            self.database_url = (
                f"postgresql://{user}:{password}@{self.db_host}:5432/{self.db_name}"
            )


env = Env()
